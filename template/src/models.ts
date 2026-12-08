import { column, Model } from 'mimarjs/model'

/** A model of the package's table. The application imports it like its own models. */
export class PackageSkeletonItem extends Model('package_skeleton_items', {
    id: column.id(),
    name: column.string(),
    ...column.timestamps(),
}) {}
