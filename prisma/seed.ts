import { PrismaClient, Prisma } from "../src/generated/client";
import { PrismaPg } from "@prisma/adapter-pg";
import "dotenv/config";
import * as bcrypt from "bcrypt";

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});

const prisma = new PrismaClient({
  adapter,
});

const categoryData: Prisma.CategoryCreateInput[] = [
  { name: "Wooden" },
  { name: "Bamboo" },
  { name: "Metal" },
];

const typeData: Prisma.TypeCreateInput[] = [
  { name: "seating" },
  { name: "lying" },
  { name: "entertainment" },
  { name: "tables" },
  { name: "storage" },
];

// သင့် ကုတ်မူရင်းအတိုင်း array ထဲတွင် password ကို "" အဖြစ်ထားရှိခြင်း
const userData: Prisma.UserCreateInput[] = [
  {
    phone: "+959778661260",
    password: "",
    randToken: "sfwfx23rbkxg982ntxf87",
  },
  {
    phone: "+959778661261",
    password: "",
    randToken: "sfwfx23rbkxg982ntxf87",
  },
  {
    phone: "+959778661262",
    password: "",
    randToken: "sfwfx23rbkxg982ntxf87",
  },
  {
    phone: "+959778661263",
    password: "",
    randToken: "sfwfx23rbkxg982ntxf87",
  },
  {
    phone: "+959778661264",
    password: "",
    randToken: "sfwfx23rbkxg982ntxf87",
  },
];

async function main() {
  console.log("Start seeding ...");

  // 1) Category (1 -> 3)
  for (const cat of categoryData) {
    await prisma.category.upsert({
      where: { name: cat.name },
      update: {},
      create: cat,
    });
  }

  // 2) Type (1 -> 5)
  for (const t of typeData) {
    await prisma.type.upsert({
      where: { name: t.name },
      update: {},
      create: t,
    });
  }

  // 3) Users
  const salt = await bcrypt.genSalt(10);
  const password = await bcrypt.hash("12345678", salt);

  for (const u of userData) {
    const hashedPassword = password;
    await prisma.user.upsert({
      where: { phone: u.phone },
      update: {},
      create: {
        phone: u.phone,
        password: hashedPassword,
        randToken: u.randToken,
        updatedAt: new Date(),
      },
    });
  }

  console.log("Seeding finished.");
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
