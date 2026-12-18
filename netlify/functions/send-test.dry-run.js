// Dry run: prints the request that would be sent. Sends nothing.
const to = process.argv[2] || "+966XXXXXXXXX";
const body = "اختبار: رسالة تجريبية من لوحة المهام";
console.log(JSON.stringify({ to, body }, null, 2));
console.log("Not sent. Real send needs Malik's approval and Netlify env vars.");
