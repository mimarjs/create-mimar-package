import { defineMigration, schema } from 'mimarjs/schema'

// Runs with the application's migrations, in the order of the file names. Publish a change to the table as a new
// migration: an application that installed an earlier version has run this one already.
export default defineMigration(async () => {
    await schema.create('package_skeleton_items', (table) => {
        table.id()
        table.string('name')
        table.timestamps()
    })
})
