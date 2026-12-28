/** @typedef {import("next/image").StaticImageData} PortfolioImage */
/**
 * @typedef {object} Project
 * @property {string} slug
 * @property {string} title
 * @property {string} discipline
 * @property {string} type
 * @property {string} description
 * @property {PortfolioImage} image
 * @property {{image: PortfolioImage, alt: string}} [detailCover]
 * @property {PortfolioImage[]} gallery
 * @property {string[]} tools
 * @property {string} status
 * @property {string[]} [categories]
 * @property {string} [year]
 * @property {string} [role]
 * @property {string} [icon]
 * @property {string | null} [externalUrl]
 * @property {string} [playUrl]
 * @property {{image: PortfolioImage, title: string, alt: string}[]} [previews]
 * @property {string} [challenge]
 * @property {string} [process]
 * @property {string} [outcome]
 * @property {string} [playStoreOptInUrl]
 * @property {string} [playStoreUrl]
 * @property {{enabled: boolean, groupName: string, groupJoinUrl: string, playStoreOptInUrl?: string, playStoreComingSoon?: boolean}} [testingAccess]
 */
/** @typedef {{id: string, title: string, alt: string, caption: string, image: PortfolioImage, size: string}} Photo */
/** @typedef {{videoId: string}} Video */
export {};
