// «العامل» (Web Worker) اللي يقرأ الـPDF في الخلفية. نحمّل الـpolyfills قبله،
// عشان يشتغل حتى في المتصفحات القديمة.
import './polyfills.js'
import 'pdfjs-dist/legacy/build/pdf.worker.mjs'
