import { type Html, html } from 'mimarjs/view'

/** A view of the package: a plain function, so the application passes its own in the provider's options. */
export type PackageSkeletonView = (data: { greeting: string }) => Html

export const packageSkeletonView: PackageSkeletonView = (data) => html`<h1>${data.greeting}</h1>`

/** The views the application chose, bound by the provider: handlers read them with resolve(PackageSkeletonViews). */
export class PackageSkeletonViews {
    readonly page: PackageSkeletonView

    constructor(page: PackageSkeletonView) {
        this.page = page
    }
}
