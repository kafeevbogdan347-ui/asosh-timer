import assert from 'node:assert/strict'
import * as local from '../src/components/LocalModel.tsx'
assert.equal(typeof local.booksForGrade, 'function', 'Офлайн-чат должен объединять встроенную библиотеку и личные книги')
const { booksForGrade, searchBooks } = local
const books = booksForGrade([], 6)
assert.equal(books.length, 4)
assert(books.every(book => book.builtIn))
for (const [query, name] of [
  ['деление дробей переворачивается', 'Математика'],
  ['приставки пребывать пришкольный', 'Русский язык'],
  ['сюжет композиция кульминация', 'Литература: разбор'],
  ['Кирила Петрович Троекуров', 'Дубровский'],
]) assert(searchBooks(books, 6, query).some(hit => hit.name.includes(name)), query)
const personal = { name: books[0].name, grade: 6, parts: [{page:1, text:'Личная заметка о вомбатах'}] }
assert.equal(booksForGrade([personal], 6).length, 5)
assert(searchBooks(booksForGrade([personal], 6), 6, 'вомбатах').length)
assert.deepEqual(booksForGrade([personal], 7), [])
assert.equal(booksForGrade([], 6).length, 4)
console.log('Встроенные материалы без импорта, поиск, личные книги и изоляция классов: OK')
