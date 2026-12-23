// حفظ صورة: في الجوال نفتح «مشاركة» عشان يحفظها في الصور، وفي الكمبيوتر تنزل كملف.
export async function shareOrDownload(blob, name, title) {
  const file = new File([blob], name, { type: 'image/png' })
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], title })
    return
  }
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
