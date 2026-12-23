// ميزات جديدة في JavaScript تحتاجها مكتبة pdfjs، وما هي موجودة في المتصفحات القديمة
// (مثل Safari قبل 17.4). هذا اسمه polyfill: نضيف الميزة بأنفسنا لو المتصفح ما يعرفها.
if (typeof Promise.withResolvers !== 'function') {
  Promise.withResolvers = function withResolvers() {
    let resolve
    let reject
    const promise = new this((res, rej) => {
      resolve = res
      reject = rej
    })
    return { promise, resolve, reject }
  }
}
