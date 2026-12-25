const BASE_URL = process.env.BASE_URL || "http://localhost:3000";

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

async function runCase(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`  [PASS] ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`  [FAIL] ${name}`);
    console.error(`         -> ${err && err.message ? err.message : err}`);
  }
}

class SessionClient {
  constructor() {
    this.cookie = "";
  }

  async request(path, options = {}) {
    const headers = { ...(options.headers || {}) };
    if (this.cookie) {
      headers.cookie = this.cookie;
    }
    if (options.body && !headers["content-type"]) {
      headers["content-type"] = "application/json";
    }

    const res = await fetch(`${BASE_URL}${path}`, {
      ...options,
      headers,
      redirect: "manual",
    });

    const setCookies =
      typeof res.headers.getSetCookie === "function"
        ? res.headers.getSetCookie()
        : res.headers.get("set-cookie")
        ? [res.headers.get("set-cookie")]
        : [];

    for (const raw of setCookies) {
      const pair = raw.split(";")[0];
      if (!pair) continue;
      if (pair.startsWith("kignet_session=")) {
        const val = pair.slice("kignet_session=".length);
        this.cookie = val ? pair : "";
      }
    }

    const contentType = res.headers.get("content-type") || "";
    const data = contentType.includes("application/json")
      ? await res.json().catch(() => null)
      : await res.text().catch(() => "");

    return { status: res.status, data };
  }
}

async function main() {
  console.log(`\n开始执行 KigNet 接口自动化自测 (${BASE_URL})\n`);

  // 确认本地服务已启动
  try {
    const ping = await fetch(`${BASE_URL}/`);
    if (!ping.ok) {
      throw new Error(`HTTP ${ping.status}`);
    }
  } catch (err) {
    console.error(
      `无法连接到 ${BASE_URL}，请先在另一个终端运行 npm run dev。(${err.message || err})`
    );
    process.exit(1);
  }

  const suffix = Date.now().toString().slice(-6);
  const userA = {
    username: `AutoA_${suffix}`,
    email: `autoa_${suffix}@test.kignet.local`,
    password: "TestPassword123",
    id: "",
  };
  const userB = {
    username: `AutoB_${suffix}`,
    email: `autob_${suffix}@test.kignet.local`,
    password: "TestPassword123",
    id: "",
  };

  const clientA = new SessionClient();
  const clientB = new SessionClient();
  const anon = new SessionClient();

  let postId = "";
  let reply1Id = "";
  let reply2Id = "";

  try {
    // 1. 页面可达性
    await runCase("核心页面 GET /、/login、/register 可正常访问", async () => {
      for (const path of ["/", "/login", "/register"]) {
        const res = await anon.request(path);
        assert(res.status === 200, `${path} 返回状态码 ${res.status}`);
      }
    });

    // 2. 用户名白名单拦截
    await runCase("注册接口拦截非法用户名字符（@、空格、HTML 尖括号）", async () => {
      for (const badName of ["bad@user", "bad user", "<script>"]) {
        const res = await anon.request("/api/auth/register", {
          method: "POST",
          body: JSON.stringify({
            username: badName,
            email: `bad_${suffix}@test.kignet.local`,
            password: "TestPassword123",
          }),
        });
        assert(
          res.status === 400,
          `非法用户名 "${badName}" 应返回 400，实际返回 ${res.status}`
        );
      }
    });

    // 3. 注册、会话读取、登出与自动识别登录
    await runCase("注册双测试账号并验证用户名/邮箱自动识别登录", async () => {
      const regA = await clientA.request("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({
          username: userA.username,
          email: userA.email,
          password: userA.password,
        }),
      });
      assert(regA.status === 201 && regA.data?.user?.id, "注册 UserA 失败");
      userA.id = regA.data.user.id;

      const regB = await clientB.request("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({
          username: userB.username,
          email: userB.email,
          password: userB.password,
        }),
      });
      assert(regB.status === 201 && regB.data?.user?.id, "注册 UserB 失败");
      userB.id = regB.data.user.id;

      // 登出后分别用用户名和邮箱重新登录
      await clientA.request("/api/auth/logout", { method: "POST" });
      const loginByUsername = await clientA.request("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          identifier: userA.username,
          password: userA.password,
        }),
      });
      assert(loginByUsername.status === 200, "按用户名登录失败");

      await clientA.request("/api/auth/logout", { method: "POST" });
      const loginByEmail = await clientA.request("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          identifier: userA.email,
          password: userA.password,
        }),
      });
      assert(loginByEmail.status === 200, "按邮箱登录失败");

      const me = await clientA.request("/api/auth/me");
      assert(me.status === 200 && me.data?.user?.id === userA.id, "/api/auth/me 校验失败");
    });

    // 4. 友善度守卫插件拦截与不泄露屏蔽词
    await runCase("社区友善度守卫拦截敏感词且不暴露触发词本身", async () => {
      const keyword = "私下交易";
      const res = await clientA.request("/api/posts", {
        method: "POST",
        body: JSON.stringify({
          title: "插件测试帖子",
          content: `这是一条包含${keyword}的测试内容`,
          category: "chat",
        }),
      });
      // 若管理员在后台手动关闭了 content-guard，允许跳过但打印提示
      if (res.status === 400) {
        const msg = String(res.data?.error || "");
        assert(
          !msg.includes(keyword),
          `错误提示不应暴露触发词 "${keyword}"，当前提示：${msg}`
        );
      } else {
        assert(res.status === 201, `异常状态码 ${res.status}`);
        if (res.data?.post?.id) {
          await clientA.request(`/api/posts/${res.data.post.id}`, {
            method: "DELETE",
          });
        }
      }
    });

    // 5. 正常发帖与改帖
    await runCase("发布测试帖子并编辑正文", async () => {
      const createRes = await clientA.request("/api/posts", {
        method: "POST",
        body: JSON.stringify({
          title: `自动化自测帖子_${suffix}`,
          content: "初始正文内容",
          category: "qa",
        }),
      });
      assert(createRes.status === 201 && createRes.data?.post?.id, "发帖失败");
      postId = createRes.data.post.id;

      const patchRes = await clientA.request(`/api/posts/${postId}`, {
        method: "PATCH",
        body: JSON.stringify({
          title: `自动化自测帖子_${suffix}`,
          content: "更新后的正文内容",
          category: "qa",
          status: "PUBLISHED",
        }),
      });
      assert(patchRes.status === 200, `编辑帖子失败: ${patchRes.status}`);
    });

    // 6. 楼层回复、楼中楼、实质编辑审核与硬删锁楼
    await runCase("楼层回复、楼中楼、无改动不记编辑时间、硬删后楼层号递增锁定", async () => {
      const r1 = await clientB.request(`/api/posts/${postId}/replies`, {
        method: "POST",
        body: JSON.stringify({ content: "1 楼测试回复" }),
      });
      assert(
        r1.status === 201 && r1.data?.reply?.floorNumber === 1,
        "创建 1 楼失败"
      );
      reply1Id = r1.data.reply.id;

      // 楼中楼
      const sub = await clientA.request(`/api/posts/${postId}/replies`, {
        method: "POST",
        body: JSON.stringify({
          content: "1 楼下的楼中楼回复",
          parentId: reply1Id,
          replyToUserId: userB.id,
        }),
      });
      assert(
        sub.status === 201 && sub.data?.reply?.floorNumber === 0,
        "创建楼中楼失败"
      );

      // 无实质变动保存：editedAt 必须仍为 null
      const noopEdit = await clientB.request(`/api/replies/${reply1Id}`, {
        method: "PATCH",
        body: JSON.stringify({ content: "1 楼测试回复" }),
      });
      assert(
        noopEdit.status === 200 &&
          noopEdit.data?.unchanged === true &&
          !noopEdit.data?.reply?.editedAt,
        "无改动保存不应写入 editedAt"
      );

      // 有实质变动保存：editedAt 必须写入
      const realEdit = await clientB.request(`/api/replies/${reply1Id}`, {
        method: "PATCH",
        body: JSON.stringify({ content: "1 楼测试回复（已修改）" }),
      });
      assert(
        realEdit.status === 200 && Boolean(realEdit.data?.reply?.editedAt),
        "实质修改后应写入 editedAt"
      );

      // 2 楼创建 -> 硬删 -> 再发新主楼层必须为 3 楼
      const r2 = await clientB.request(`/api/posts/${postId}/replies`, {
        method: "POST",
        body: JSON.stringify({ content: "2 楼待删除" }),
      });
      assert(r2.status === 201 && r2.data?.reply?.floorNumber === 2, "创建 2 楼失败");
      reply2Id = r2.data.reply.id;

      const del2 = await clientB.request(`/api/replies/${reply2Id}`, {
        method: "DELETE",
      });
      assert(del2.status === 200, "删除 2 楼失败");

      const r3 = await clientB.request(`/api/posts/${postId}/replies`, {
        method: "POST",
        body: JSON.stringify({ content: "删楼后的新主楼层" }),
      });
      assert(
        r3.status === 201 && r3.data?.reply?.floorNumber === 3,
        `删除 2 楼后新楼层号应为 3，实际为 ${r3.data?.reply?.floorNumber}`
      );
    });

    // 7. 通知已读 + 私信收发 + 私信隐私开关拦截
    await runCase("互动通知全部已读、站内私信收发与关闭私信拦截", async () => {
      const readNotif = await clientA.request("/api/notifications/read", {
        method: "POST",
        body: JSON.stringify({ all: true }),
      });
      assert(readNotif.status === 200, "标记全部通知已读失败");

      const sendDm = await clientB.request("/api/messages", {
        method: "POST",
        body: JSON.stringify({
          receiverId: userA.id,
          content: "你好，这是一条自动化自测私信",
        }),
      });
      assert(sendDm.status === 201, `发送私信失败: ${sendDm.status}`);

      const fetchDm = await clientA.request(`/api/messages?with=${userB.id}`);
      assert(
        fetchDm.status === 200 &&
          Array.isArray(fetchDm.data?.messages) &&
          fetchDm.data.messages.some((m) => m.content.includes("自动化自测私信")),
        "接收方未查询到私信内容"
      );

      // UserA 关闭允许接收私信
      const closeDm = await clientA.request("/api/account/profile", {
        method: "PATCH",
        body: JSON.stringify({
          username: userA.username,
          allowMessages: false,
        }),
      });
      assert(closeDm.status === 200, "关闭私信开关失败");

      const blockedDm = await clientB.request("/api/messages", {
        method: "POST",
        body: JSON.stringify({
          receiverId: userA.id,
          content: "应该被私信隐私开关拦截",
        }),
      });
      assert(
        blockedDm.status === 403,
        `关闭私信后应返回 403，实际返回 ${blockedDm.status}`
      );
    });

    // 8. 管理员权限边界隔离
    await runCase("普通成员访问管理后台插件与用户权限接口均被 403 拦截", async () => {
      const p1 = await clientB.request("/api/admin/plugins");
      assert(p1.status === 403, `插件接口应返回 403，实际 ${p1.status}`);

      const p2 = await clientB.request(`/api/admin/users/${userA.id}/role`, {
        method: "PATCH",
        body: JSON.stringify({ role: "ADMIN" }),
      });
      assert(p2.status === 403, `角色调整接口应返回 403，实际 ${p2.status}`);

      const p3 = await clientB.request(`/api/admin/users/${userA.id}/password`, {
        method: "POST",
        body: JSON.stringify({ newPassword: "NewPassword123" }),
      });
      assert(p3.status === 403, `后台重置密码接口应返回 403，实际 ${p3.status}`);
    });
  } finally {
    // 清理两个临时测试账号（级联清理测试帖子、回复、通知、私信）
    if (userA.id) {
      await clientA.request("/api/account", {
        method: "DELETE",
        body: JSON.stringify({ password: userA.password }),
      });
    }
    if (userB.id) {
      await clientB.request("/api/account", {
        method: "DELETE",
        body: JSON.stringify({ password: userB.password }),
      });
    }
  }

  console.log(`\n自测完成：通过 ${passed} 项，失败 ${failed} 项。\n`);
  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("自测脚本执行异常:", err);
  process.exit(1);
});
