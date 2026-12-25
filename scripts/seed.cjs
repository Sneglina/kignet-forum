if (!process.env.DATABASE_URL) {
  console.error("请先设置环境变量 DATABASE_URL（例如 Neon PostgreSQL 连接串）后再运行种子脚本。");
  process.exit(1);
}

const crypto = require("crypto");
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

const DEMO_PASSWORD = "kignet123";

const SEED_USERS = [
  {
    id: "seed-user-lin",
    username: "Lin_Kigu",
    email: "lin@demo.kignet.local",
    role: "USER",
    bio: "周末爱约外拍的常驻 Kiger，喜欢自然光和日系街景，欢迎交流动作与构图。",
    coverTheme: "mist",
    identityTag: "kiger",
    characterTags: "初音未来,蕾姆,原创OC",
    city: "上海",
    allowMessages: true,
  },
  {
    id: "seed-user-sora",
    username: "Sora_Photo",
    email: "sora@demo.kignet.local",
    role: "USER",
    bio: "业余二次元与 Kig 人像摄影，偏好柔和窗光和逆光氛围，主用 50mm 定焦。",
    coverTheme: "indigo",
    identityTag: "photographer",
    characterTags: "人像外拍,室内棚拍",
    city: "杭州",
    allowMessages: true,
  },
  {
    id: "seed-user-momo",
    username: "Momo_Handler",
    email: "momo@demo.kignet.local",
    role: "USER",
    bio: "常驻西南漫展的后勤与毛娘，擅长顺毛、修鬓角和现场动线引导。",
    coverTheme: "dawn",
    identityTag: "handler",
    characterTags: "假发打理,出展后勤",
    city: "成都",
    allowMessages: true,
  },
  {
    id: "seed-user-haru",
    username: "Haru_Newbie",
    email: "haru@demo.kignet.local",
    role: "USER",
    bio: "刚入坑不久的观望萌新，正在认真学习假发护理和出展礼仪，请多指教！",
    coverTheme: "slate",
    identityTag: "newbie",
    characterTags: "入坑学习中",
    city: "广州",
    allowMessages: true,
  },
];

const SEED_POSTS = [
  {
    id: "seed-post-1",
    authorId: "seed-user-lin",
    category: "photos",
    title: "秋日银杏大道外拍小记：初音未来常服返图与构图心得",
    content:
      "趁着周末下午三点半的斜阳，和摄影小伙伴去公园银杏道拍了一组常服外拍。\n\n这次刻意挑了低饱和度的针织开衫配浅色百褶裙，跟金黄色的落叶反差刚好不会抢戏。动作方面发现微微侧身 30 度、下巴轻收一点，面壳在自然侧光下的立体感最好看。\n\n提醒想拍落叶景的同好：风大时长双马尾很容易飘到肩前，提前备一瓶顺发喷雾和两枚隐形发夹会省心很多！",
    lastFloorNumber: 2,
    hoursAgo: 26,
  },
  {
    id: "seed-post-2",
    authorId: "seed-user-sora",
    category: "photos",
    title: "室内柔和窗光棚拍分享：避免面壳反光过曝的三点布光经验",
    content:
      "很多刚接触 Kig 拍摄的摄影朋友反馈，面壳额头和脸颊位置容易出现一大块死白高光。最近几次棚拍总结了三个很实用的小技巧：\n\n1. 主灯尽量加大型柔光箱或反光伞，离主体稍近一点，让过渡更柔和；\n2. 机位与灯位夹角保持在 45 度左右，避免正对镜面反射角；\n3. 后期在 Lightroom 里稍微压一点高光、提一点阴影，皮肤和眼妆细节会立刻出来。\n\n欢迎大家在楼下补充自己的布光方案。",
    lastFloorNumber: 2,
    hoursAgo: 18,
  },
  {
    id: "seed-post-3",
    authorId: "seed-user-momo",
    category: "qa",
    title: "【新手向】超长假发外拍防打结与回程收纳经验整理",
    content:
      "出展和外拍最让人头疼的往往不是穿戴本身，而是回程后打成一团的 100cm+ 长假发。分享一套我自己用了两年的护毛流程：\n\n- 出发前：把发尾分层喷少量抗静电护理液，用宽齿钢梳从发尾往上分段梳通；\n- 拍摄间隙：只要停下来休息超过 5 分钟，就让后勤顺手把摩擦最多的后颈处梳开，别等回家再处理；\n- 收纳时：套回发网后顺着发流轻卷成大圈，平放进硬壳收纳箱，避免被重物压出死折。\n\n如果已经严重打结，可以先用低温蒸气微微软化再一点点挑开，千万不要硬扯。",
    lastFloorNumber: 2,
    hoursAgo: 14,
  },
  {
    id: "seed-post-4",
    authorId: "seed-user-haru",
    category: "qa",
    title: "想请教一下：夏天室内展穿肤衣和头壳有什么实用的降温小技巧？",
    content:
      "计划今年夏天第一次以完整造型去室内漫展，但有点担心闷热和中暑问题。\n\n目前看到大家提到的有冰丝打底、挂脖小风扇、头壳内加装微型静音风扇，以及带电解质水定时回休息区摘头透气。想听听有经验的前辈们，哪些是真的实用、哪些反而容易增加负重？感谢大家！",
    lastFloorNumber: 2,
    hoursAgo: 9,
  },
  {
    id: "seed-post-5",
    authorId: "seed-user-momo",
    category: "chat",
    title: "大家第一次完整出展时，最难忘的一个小瞬间是什么？",
    content:
      "我先来：我第一次当后勤陪朋友出展的时候，紧张得全程盯着路况和台阶，生怕朋友看不清脚下。结果走到休息区时，有个小朋友特别有礼貌地跑过来递了一颗水果糖，还小声说「姐姐的头发好好看」。那一刻觉得拎了一上午的包全值了。\n\n你们第一次出展或外拍，有没有类似的小插曲？",
    lastFloorNumber: 1,
    hoursAgo: 5,
  },
  {
    id: "seed-post-6",
    authorId: "seed-user-lin",
    category: "events",
    title: "本周末杭州西湖周边轻外拍约伴，已有摄影，诚邀 1 位后勤小伙伴",
    content:
      "时间：本周六下午 14:00 - 17:00（遇雨顺延）\n地点：杭州西湖冷门林荫步道（人流少，方便拍摄）\n目前阵容：1 位 Kiger（常服造型）+ 1 位摄影（Sora_Photo）\n\n希望约 1 位有耐心、细心的后勤小伙伴帮忙看路、整理裙摆和照看随身包，拍完可以一起在附近喝下午茶交流，互相尊重边界、轻松愉快为主。有意向的朋友可以直接回复或站内私信我。",
    lastFloorNumber: 2,
    hoursAgo: 2,
  },
];

const SEED_REPLIES = [
  // Post 1: 2 top-level floors + 4 sub-replies on floor 1 (demonstrates collapse/expand!)
  {
    id: "seed-reply-1-1",
    postId: "seed-post-1",
    authorId: "seed-user-sora",
    floorNumber: 1,
    parentId: null,
    replyToUserId: null,
    content: "30 度侧身配合下午三点半的逆光确实最出片！下次我们可以试试带一块小型反光板给暗部补一点眼神光。",
    minutesAgo: 1400,
  },
  {
    id: "seed-reply-1-1-a",
    postId: "seed-post-1",
    authorId: "seed-user-lin",
    floorNumber: 0,
    parentId: "seed-reply-1-1",
    replyToUserId: "seed-user-sora",
    content: "好主意！那我下次包里塞一块折叠反光板。",
    minutesAgo: 1380,
  },
  {
    id: "seed-reply-1-1-b",
    postId: "seed-post-1",
    authorId: "seed-user-momo",
    floorNumber: 0,
    parentId: "seed-reply-1-1",
    replyToUserId: "seed-user-lin",
    content: "反光板建议选 60cm 的，一个人单手举着也不会太吃风。",
    minutesAgo: 1350,
  },
  {
    id: "seed-reply-1-1-c",
    postId: "seed-post-1",
    authorId: "seed-user-haru",
    floorNumber: 0,
    parentId: "seed-reply-1-1",
    replyToUserId: "seed-user-momo",
    content: "学到了，顺手记进我的外拍装备清单里！",
    minutesAgo: 1320,
  },
  {
    id: "seed-reply-1-1-d",
    postId: "seed-post-1",
    authorId: "seed-user-sora",
    floorNumber: 0,
    parentId: "seed-reply-1-1",
    replyToUserId: "seed-user-momo",
    content: "同意，80cm 以上在户外稍微起风就像风筝一样。",
    minutesAgo: 1300,
  },
  {
    id: "seed-reply-1-2",
    postId: "seed-post-1",
    authorId: "seed-user-haru",
    floorNumber: 2,
    parentId: null,
    replyToUserId: null,
    content: "针织开衫配百褶裙的配色思路好温柔，请问发夹一般别在鬓角内侧吗？",
    minutesAgo: 1200,
  },

  // Post 2
  {
    id: "seed-reply-2-1",
    postId: "seed-post-2",
    authorId: "seed-user-lin",
    floorNumber: 1,
    parentId: null,
    replyToUserId: null,
    content: "45 度布光那条太有用了，之前室内直射闪光灯把额头拍得像发光灯泡一样。",
    minutesAgo: 960,
  },
  {
    id: "seed-reply-2-2",
    postId: "seed-post-2",
    authorId: "seed-user-momo",
    floorNumber: 2,
    parentId: null,
    replyToUserId: null,
    content: "如果场地没有柔光箱，用白墙跳闪也能柔和很多，应急很方便。",
    minutesAgo: 900,
  },

  // Post 3
  {
    id: "seed-reply-3-1",
    postId: "seed-post-3",
    authorId: "seed-user-haru",
    floorNumber: 1,
    parentId: null,
    replyToUserId: null,
    content: "干货收藏了！请问宽齿钢梳和气囊梳哪个更不容易拉毛？",
    minutesAgo: 720,
  },
  {
    id: "seed-reply-3-1-a",
    postId: "seed-post-3",
    authorId: "seed-user-momo",
    floorNumber: 0,
    parentId: "seed-reply-3-1",
    replyToUserId: "seed-user-haru",
    content: "日常顺毛用气囊钢针梳，解开缠结时用宽齿扁梳更顺手，两把配合最好。",
    minutesAgo: 700,
  },
  {
    id: "seed-reply-3-2",
    postId: "seed-post-3",
    authorId: "seed-user-lin",
    floorNumber: 2,
    parentId: null,
    replyToUserId: null,
    content: "休息间隙顺手梳后颈这招真的救了我的长双马尾好多次。",
    minutesAgo: 650,
  },

  // Post 4
  {
    id: "seed-reply-4-1",
    postId: "seed-post-4",
    authorId: "seed-user-momo",
    floorNumber: 1,
    parentId: null,
    replyToUserId: null,
    content: "最核心的一条其实是「控制单次穿戴时长」：每 40-50 分钟一定回休息区摘头喝水，比堆一堆降温配件管用得多。",
    minutesAgo: 480,
  },
  {
    id: "seed-reply-4-2",
    postId: "seed-post-4",
    authorId: "seed-user-lin",
    floorNumber: 2,
    parentId: null,
    replyToUserId: null,
    content: "头壳里贴一块薄的吸汗额头垫也很重要，不然汗流进眼睛里在展馆里没法马上擦。",
    minutesAgo: 420,
  },

  // Post 5
  {
    id: "seed-reply-5-1",
    postId: "seed-post-5",
    authorId: "seed-user-sora",
    floorNumber: 1,
    parentId: null,
    replyToUserId: null,
    content: "我第一次给 Kig 拍场照时，拍完回看屏幕上那个眼神还原度，直接被惊艳到入坑摄影分支了。",
    minutesAgo: 240,
  },

  // Post 6
  {
    id: "seed-reply-6-1",
    postId: "seed-post-6",
    authorId: "seed-user-sora",
    floorNumber: 1,
    parentId: null,
    replyToUserId: null,
    content: "摄影已就位！周六天气预报是多云微风，光线条件很理想。",
    minutesAgo: 90,
  },
  {
    id: "seed-reply-6-2",
    postId: "seed-post-6",
    authorId: "seed-user-haru",
    floorNumber: 2,
    parentId: null,
    replyToUserId: null,
    content: "可惜我在广州，不然真想去帮忙顺便现场学习一下外拍流程！祝出片顺利～",
    minutesAgo: 45,
  },
];

async function cleanSeedData() {
  await prisma.notification.deleteMany({
    where: { id: { startsWith: "seed-" } },
  });
  await prisma.directMessage.deleteMany({
    where: { id: { startsWith: "seed-" } },
  });
  await prisma.bookmark.deleteMany({
    where: { id: { startsWith: "seed-" } },
  });
  await prisma.reply.deleteMany({
    where: { id: { startsWith: "seed-" } },
  });
  await prisma.post.deleteMany({
    where: { id: { startsWith: "seed-" } },
  });
  await prisma.user.deleteMany({
    where: { id: { startsWith: "seed-" } },
  });
  console.log("已清理全部演示数据（不影响你的真实账号和帖子）。");
}

async function seedData() {
  const now = Date.now();
  const passwordHash = hashPassword(DEMO_PASSWORD);

  // 1. 创建/更新演示用户
  for (const u of SEED_USERS) {
    await prisma.user.upsert({
      where: { id: u.id },
      update: {
        bio: u.bio,
        coverTheme: u.coverTheme,
        identityTag: u.identityTag,
        characterTags: u.characterTags,
        city: u.city,
        allowMessages: u.allowMessages,
      },
      create: {
        id: u.id,
        username: u.username,
        email: u.email,
        passwordHash,
        role: u.role,
        bio: u.bio,
        coverTheme: u.coverTheme,
        identityTag: u.identityTag,
        characterTags: u.characterTags,
        city: u.city,
        allowMessages: u.allowMessages,
      },
    });
  }

  // 2. 创建/更新演示帖子
  for (const p of SEED_POSTS) {
    const createdAt = new Date(now - p.hoursAgo * 60 * 60 * 1000);
    await prisma.post.upsert({
      where: { id: p.id },
      update: {
        title: p.title,
        content: p.content,
        category: p.category,
      },
      create: {
        id: p.id,
        authorId: p.authorId,
        category: p.category,
        title: p.title,
        content: p.content,
        status: "PUBLISHED",
        lastFloorNumber: p.lastFloorNumber,
        createdAt,
        updatedAt: createdAt,
      },
    });
  }

  // 3. 创建演示回复与楼中楼（先主楼层，再楼中楼）
  const orderedReplies = [
    ...SEED_REPLIES.filter((r) => !r.parentId),
    ...SEED_REPLIES.filter((r) => Boolean(r.parentId)),
  ];

  for (const r of orderedReplies) {
    const createdAt = new Date(now - r.minutesAgo * 60 * 1000);
    await prisma.reply.upsert({
      where: { id: r.id },
      update: { content: r.content },
      create: {
        id: r.id,
        postId: r.postId,
        authorId: r.authorId,
        floorNumber: r.floorNumber,
        parentId: r.parentId,
        replyToUserId: r.replyToUserId,
        content: r.content,
        createdAt,
        updatedAt: createdAt,
      },
    });
  }

  // 4. 创建演示收藏
  const demoBookmarks = [
    { id: "seed-bm-1", userId: "seed-user-haru", postId: "seed-post-3" },
    { id: "seed-bm-2", userId: "seed-user-haru", postId: "seed-post-2" },
    { id: "seed-bm-3", userId: "seed-user-lin", postId: "seed-post-2" },
  ];
  for (const bm of demoBookmarks) {
    await prisma.bookmark.upsert({
      where: { userId_postId: { userId: bm.userId, postId: bm.postId } },
      update: {},
      create: bm,
    });
  }

  // 5. 给当前站点的真实管理员发一条欢迎私信，方便立刻体验消息中心未读角标
  const adminUser = await prisma.user.findFirst({
    where: {
      role: "ADMIN",
      NOT: { id: { startsWith: "seed-" } },
    },
    select: { id: true, username: true },
  });

  if (adminUser) {
    await prisma.directMessage.upsert({
      where: { id: "seed-dm-welcome" },
      update: {},
      create: {
        id: "seed-dm-welcome",
        senderId: "seed-user-lin",
        receiverId: adminUser.id,
        content: `你好 ${adminUser.username}！欢迎体验 KigNet 社区演示数据，有任何外拍或版块建议都可以直接在这里私信交流～`,
        isRead: false,
        createdAt: new Date(now - 10 * 60 * 1000),
      },
    });
  }

  console.log("演示数据填充完成！");
  console.log(`已写入 ${SEED_USERS.length} 位社区成员、${SEED_POSTS.length} 篇跨版块帖子、${SEED_REPLIES.length} 条楼层与楼中楼回复。`);
  console.log(`所有演示账号统一密码：${DEMO_PASSWORD}`);
  console.table(
    SEED_USERS.map((u) => ({
      用户名: u.username,
      邮箱: u.email,
      身份: u.identityTag,
      城市: u.city,
    }))
  );
}

async function main() {
  if (process.argv.includes("--clean")) {
    await cleanSeedData();
  } else {
    await seedData();
  }
}

main()
  .catch((err) => {
    console.error("执行失败:", err.message || err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
