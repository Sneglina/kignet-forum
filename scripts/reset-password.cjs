const crypto = require("crypto");
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function main() {
  const [, , username, newPassword] = process.argv;

  if (!username) {
    const users = await prisma.user.findMany({
      select: { username: true, email: true, role: true },
      orderBy: { createdAt: "asc" },
    });
    console.table(users);
    return;
  }

  const target = await prisma.user.findUnique({
    where: { username },
    select: { id: true, username: true, email: true, role: true },
  });

  if (!target) {
    console.log(`未找到用户名为 "${username}" 的账号，当前所有账号如下：`);
    const users = await prisma.user.findMany({
      select: { username: true, email: true, role: true },
      orderBy: { createdAt: "asc" },
    });
    console.table(users);
    return;
  }

  if (!newPassword) {
    console.log("账号信息:", target);
    return;
  }

  const salt = crypto.randomBytes(16).toString("hex");
  const hash =
    salt + ":" + crypto.scryptSync(newPassword, salt, 64).toString("hex");

  const updated = await prisma.user.update({
    where: { id: target.id },
    data: { passwordHash: hash },
    select: { username: true, email: true, role: true },
  });

  console.log(`已将 ${updated.username} 的密码重置为 ${newPassword}`);
  console.log("对应登录邮箱:", updated.email);
}

main()
  .catch((err) => {
    console.error("执行失败:", err.message || err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
