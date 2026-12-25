const { execSync } = require("child_process");

function run(cmd) {
  console.log(`\n> ${cmd}`);
  execSync(cmd, { stdio: "inherit" });
}

// 1. 生成 Prisma Client
run("npx prisma generate");

// 2. 若已配置云端 PostgreSQL 连接串，则自动同步数据表结构
if (process.env.DATABASE_URL && /^postgres(ql)?:\/\//i.test(process.env.DATABASE_URL)) {
  run("npx prisma db push --skip-generate");
} else {
  console.log("\n[提示] 未检测到 PostgreSQL DATABASE_URL，跳过自动同步表结构。");
}

// 3. 执行 Next.js 生产构建
run("npx next build");
