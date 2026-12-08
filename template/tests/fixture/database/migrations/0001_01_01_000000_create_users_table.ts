import { defineMigration, schema } from 'mimarjs/schema'

// A migration of the fixture application: the package's migrations run with it, in the order of the file names.
export default defineMigration(async () => {
    await schema.create('users', (table) => {
        table.id()
        table.string('email')
    })
})
