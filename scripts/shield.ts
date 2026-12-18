import type { Plugin } from 'vite';
import { readFileSync, readdirSync, writeFileSync, lstatSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { transform } from 'esbuild';

export function shield(env: Record<string,string>): Plugin {
  const copyright = readFileSync('LICENSE', 'utf8');
  const secrets = [env.DEV_PASSWORD, ...(env.CLASS_CODES || '').split(',').map(p => p.split(':')[1]),
    ...Object.entries(env).filter(([k]) => /^(GEMINI_API_KEY|OPENAI_API_KEY|FIREBASE_PRIVATE_KEY)$/.test(k)).map(([,v]) => v)]
    .map(v => v?.trim()).filter((v): v is string => !!v && v.length >= 6);
  return {
    name: 'asosh-shield', apply: 'build', enforce: 'post',
    buildStart() {
      if (process.env.GITHUB_ACTIONS && process.env.GITHUB_EVENT_NAME !== 'pull_request' &&
          process.env.ASOSH_RELEASE === '1' && !env.DEV_PASSWORD?.trim()) this.error('Missing DEV_PASSWORD');
    },
    async writeBundle(options, bundle) {
      const dir = options.dir!;
      const packages = new Set<string>();
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== 'chunk') continue;
        for (const id of Object.keys(chunk.modules)) {
          const root = id.replace(/^\0/, '').replaceAll('\\','/').match(/^(.+\/node_modules\/(?:@[^/]+\/)?[^/]+)/)?.[1];
          if (root && existsSync(join(root,'package.json'))) packages.add(root);
        }
      }
      const notices = [...packages].sort().map(root => {
        const pkg = JSON.parse(readFileSync(join(root,'package.json'),'utf8'));
        const texts = readdirSync(root).filter(f => /^(licen[cs]e|notice|copying)([.-]|$)/i.test(f) && lstatSync(join(root,f)).isFile());
        return [pkg.name+' '+pkg.version+' '+JSON.stringify(pkg.license), ...texts.map(f => readFileSync(join(root,f),'utf8'))].join('\n');
      });
      writeFileSync(join(dir,'LICENSE.txt'), copyright);
      writeFileSync(join(dir,'THIRD-PARTY.txt'), notices.join('\n\n'));
      const hash = createHash('sha256');
      const preload: string[] = [];
      for (const file of readdirSync(dir,{recursive:true,encoding:'utf8'}).sort()) {
        const path = join(dir,file);
        const stat = lstatSync(path);
        if (stat.isDirectory()) continue;
        const name = file.replaceAll('\\','/');
        if (!stat.isFile() || /(^|\/)\.(?!nojekyll$)|\.(map|tsx?|jsx|pem|key|log|bak|sql|csv|zip|sqlite|env|p12|jks)$|(^|\/)(credentials|service[-_]?account|users|students|roster|backup)[^/]*\.json$/i.test(name))
          this.error('Unapproved release file: '+name);
        let data = readFileSync(path);
        if (name.endsWith('.html')) {
          // Remove indentation only between structural tags, keeping inline text and raw blocks intact.
          data = Buffer.from(data.toString().replace(/<(script|style|textarea|pre)\b[^>]*>[\s\S]*?<\/\1>|>\s*\n\s*(?=<\/?(?:html|head|body|meta|title|link|main|section|div|script)\b)/gi,
            part => part.startsWith('>') ? '>' : part));
          writeFileSync(path,data);
        }
        const body = data.toString();
        if (/(?:[#@]\s*sourceMappingURL\s*=|-----BEGIN [\w ]*PRIVATE KEY-----|github_pat_[\w]{30,}|gh[pousr]_[\w]{30,}|sk-[\w-]{32,})/.test(body) ||
            secrets.some(value => body.includes(value))) this.error('Sensitive data or map in '+name);
        if (/\.(html|js|json|md|svg|txt)$/i.test(name) && !['THIRD-PARTY.txt','LICENSE.txt'].includes(name) &&
            /[\w.+-]+@(?:mail\.ru|bk\.ru|gmail\.com|yandex\.ru|icloud\.com)\b|\+7[ (.-]*9\d{2}[ ).-]*\d{3}[ .-]*\d{2}[ .-]*\d{2}\b/i.test(body))
          this.error('Review possible personal contact in '+name);
        if (name === 'sw.js') continue;
        hash.update(name).update(data);
        if (/^assets\/.*\.(js|css)$/.test(name)) preload.push(name);
      }
      const sw = join(dir,'sw.js');
      const source = readFileSync(sw,'utf8');
      const version = hash.update(source).digest('hex').slice(0,20);
      const worker = source.replace('__SHIELD_REV__',version).replace('/* preload */',preload.map(n => 'BASE + '+JSON.stringify(n)).join(','));
      writeFileSync(sw,(await transform(worker,{minify:true,target:'es2019',legalComments:'inline'})).code);
    }
  };
}
