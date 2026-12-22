// Le trasformazioni di Cloudinary stanno fra `/image/upload/` e la versione dell'asset:
// https://cloudinary.com/documentation/transformation_reference
const UPLOAD_SEGMENT = '/image/upload/'
const CLOUDINARY_ORIGIN = 'https://res.cloudinary.com/'

function isTransformable(src: string): boolean {
  return src.startsWith(CLOUDINARY_ORIGIN) && src.includes(UPLOAD_SEGMENT)
}

export function panelImageUrl(src: string, width: number): string {
  if (!isTransformable(src)) return src
  return src.replace(UPLOAD_SEGMENT, `${UPLOAD_SEGMENT}f_auto,q_auto,c_limit,w_${width}/`)
}

export function panelImageSrcset(src: string, widths: readonly number[]): string | undefined {
  if (!isTransformable(src)) return undefined
  return widths.map((width) => `${panelImageUrl(src, width)} ${width}w`).join(', ')
}
