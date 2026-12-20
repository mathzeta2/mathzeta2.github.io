// 使用同源文件服务时填 ""，独立服务填写 HTTPS 源地址，尚未连接时填 null。
window.YANSHU_API_ORIGIN = window.location.hostname === "mathzeta2.github.io" ? "https://yanshu-math-papers.mathzeta2.workers.dev" : "";
window.YANSHU_API_FALLBACK_ORIGIN = window.location.hostname === "mathzeta2.github.io" ? "https://yanshu-papers-upload.pages.dev" : null;
