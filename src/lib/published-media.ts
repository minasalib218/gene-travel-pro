import { unstable_cache } from "next/cache";
import { cdnImage } from "./cdn-image";
import localPhotos from "./local-images.json";
// Public rendering only. Keep the CMS originals intact for future recovery.
// Match each published upload by its immutable filename. New CMS uploads keep their own URLs.
const planPhotos: Record<string, string> = {
  "9492b505-4772-4164-8055-589a1f49060f.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797684620/gene-travel/ready-plans/japan-tokyo-home.jpg",
  "84b4807a-3256-4206-b492-3f18f594de6c.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797684622/gene-travel/ready-plans/japan-tokyo-card.jpg",
  "b7001b44-85a9-4d5d-9548-0f9fd637812a.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797684620/gene-travel/ready-plans/japan-tokyo-home.jpg",
  "18105519-5e4f-49c5-bdf8-9e3a3bd8beb3.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797683954/gene-travel/ready-plans/plan-1-hero.jpg",
  "fb4afd02-efed-4688-9c54-bac8090ddaed.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797683959/gene-travel/ready-plans/plan-1-card.jpg",
  "31c37a5c-9065-41fa-b19f-5c6829fa0ee2.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797683954/gene-travel/ready-plans/plan-1-hero.jpg",
  "5888b533-6011-4a97-b491-d9b8ac42ac8a.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797531513/gene-travel/static/b19c9302f6af0494ee2e46db5bb465c9.jpg",
  "ce50b665-3a71-4f2d-a4bb-dcc4e4d46ec4.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797683962/gene-travel/ready-plans/plan-2-card.jpg",
  "19b1ad0b-0095-4ebc-a7d1-1ef01b0fb533.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797531513/gene-travel/static/b19c9302f6af0494ee2e46db5bb465c9.jpg",
  "9a2bba67-5e84-4783-8993-7f60ec5f509f.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797531463/gene-travel/static/2c3236d0c9bbb74a78367addc7377d5f.jpg",
  "a75a0fca-1f50-43f1-9ade-d81aeedef790.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797531463/gene-travel/static/2c3236d0c9bbb74a78367addc7377d5f.jpg",
  "6427b947-1bf2-40ef-b64f-935da264a0af.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797531463/gene-travel/static/2c3236d0c9bbb74a78367addc7377d5f.jpg",
  "840d3b38-71b7-4082-8fad-010aeea73e7d.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797531343/gene-travel/static/82e04c007b9d346d236a2c856d32df22.jpg",
  "88f335da-5904-46c7-8f99-830d05b87146.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797531343/gene-travel/static/82e04c007b9d346d236a2c856d32df22.jpg",
  "48b617f5-866f-4501-b083-e013bcec2be9.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797531343/gene-travel/static/82e04c007b9d346d236a2c856d32df22.jpg",
  "aaa4f302-86ba-4977-81a2-5be60552d4f5.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797684625/gene-travel/ready-plans/venice-lagoon-sunset.jpg",
  "0d3326c6-0274-442a-a36a-f9441a256be1.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797684625/gene-travel/ready-plans/venice-lagoon-sunset.jpg",
  "4571b98b-cf7a-4169-88ea-1c0c4eaa05d8.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797684625/gene-travel/ready-plans/venice-lagoon-sunset.jpg",
  "14608ce8-67c4-484f-908c-c8e3b3ff96f5.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797531376/gene-travel/static/f13cbd08dbb7736481a40e3f29d9aafc.jpg",
  "2bec6ac9-f75e-4f85-9835-da4642b78fc0.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797683970/gene-travel/ready-plans/plan-6-card.jpg",
  "811a9243-ea7d-4b32-84c1-a705a2a7b117.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797531376/gene-travel/static/f13cbd08dbb7736481a40e3f29d9aafc.jpg",
  "a9263cfd-90b1-4248-9a0d-4665cf7e8220.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797531402/gene-travel/static/2a989a9af37ed329ef5e21ac1b8e8d44.jpg",
  "8f71a5ef-25a0-402a-b86b-43f5d31f8186.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797531265/gene-travel/static/af4c85135607e0304c9cfaa4151e817d.jpg",
  "f1f38a80-789f-4202-a4d4-e0a3b78a076b.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797531402/gene-travel/static/2a989a9af37ed329ef5e21ac1b8e8d44.jpg",
  "837694ea-c47e-4bef-9c15-b81c44df07ff.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797683978/gene-travel/ready-plans/plan-8-hero.jpg",
  "39a10b53-75b3-42f2-9267-fc1f4cf97def.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797531321/gene-travel/static/c0666407ac088d7f7969c6e3463ac3f4.jpg",
  "d18382bd-fc60-4cb9-8efb-53efec818b9b.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797683978/gene-travel/ready-plans/plan-8-hero.jpg",
  "510e6498-fe94-4cbc-a3d6-36628b45d55c.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797531434/gene-travel/static/49828b0a5414eee2eb95a9a9c48f05d2.jpg",
  "ea543e30-214c-440f-9db3-730a9977d648.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797683974/gene-travel/ready-plans/plan-9-card.jpg",
  "8dcc3ff0-ea3d-4ad8-ba57-8c5626f027ce.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797531434/gene-travel/static/49828b0a5414eee2eb95a9a9c48f05d2.jpg",
  "0494261f-c55e-4a89-abe9-a221ac0bbc9a.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797506835/gene-travel/ready-plans/0494261f-c55e-4a89-abe9-a221ac0bbc9a.jpg",
  "161d6068-769e-487c-906b-2e229ff47c45.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797506835/gene-travel/ready-plans/0494261f-c55e-4a89-abe9-a221ac0bbc9a.jpg",
  "81accec7-38f6-4a7e-aaf9-38e26be1ed78.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797506835/gene-travel/ready-plans/0494261f-c55e-4a89-abe9-a221ac0bbc9a.jpg"
};

const mirrors: Record<string,string> = {
  "1d4be7b3-a5f8-4646-b7b9-0e0ff656354f.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797506942/gene-travel/destinations/2edb5cf4-06ce-4b74-98b9-bbfc6f3b7aa7.jpg",
  "fee077ba-c77e-4d47-a28a-e365420e7c0c.webp": "https://res.cloudinary.com/trw9psan/image/upload/v1797506825/gene-travel/destinations/2f07823f-503e-4568-b0a6-a5f616d25789.webp",
  "99f1625e-b299-44ca-beec-1e840e8f8107.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797506835/gene-travel/ready-plans/0494261f-c55e-4a89-abe9-a221ac0bbc9a.jpg",
  "69b73303-8af7-498c-bac2-f8eaf32cb794.webp": "https://res.cloudinary.com/trw9psan/image/upload/v1797506825/gene-travel/destinations/2f07823f-503e-4568-b0a6-a5f616d25789.webp",
  "0494261f-c55e-4a89-abe9-a221ac0bbc9a.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797506835/gene-travel/ready-plans/0494261f-c55e-4a89-abe9-a221ac0bbc9a.jpg",
  "510e6498-fe94-4cbc-a3d6-36628b45d55c.jpg": "/travel-art/philippines-chocolate-hills-island-blues-el-nido-lagoons",
  "837694ea-c47e-4bef-9c15-b81c44df07ff.jpg": "/travel-art/vietnam-golden-coast-lantern-nights-phu-quoc-blue",
  "a9263cfd-90b1-4248-9a0d-4665cf7e8220.jpg": "/travel-art/indonesia-sacred-bali-nusa-penida-blue",
  "840d3b38-71b7-4082-8fad-010aeea73e7d.jpg": "/travel-art/spain-gaudi-dreams-and-andalusian-nights",
  "14608ce8-67c4-484f-908c-c8e3b3ff96f5.jpg": "/travel-art/spain-portugal-gaudi-royal-iberia-atlantic-rivers",
  "aaa4f302-86ba-4977-81a2-5be60552d4f5.jpg": "/travel-art/venice-beyond-the-canals-adriatic-beach-escape",
  "9492b505-4772-4164-8055-589a1f49060f.jpg": "/travel-art/japan-golden-soul-escape",
  "9a2bba67-5e84-4783-8993-7f60ec5f509f.jpg": "/travel-art/swiss-alpine-dream",
  "18105519-5e4f-49c5-bdf8-9e3a3bd8beb3.jpg": "/travel-art/bali-spirit-and-island-glow",
  "5888b533-6011-4a97-b491-d9b8ac42ac8a.jpg": "/travel-art/portugal-atlantic-charm",
  "2f07823f-503e-4568-b0a6-a5f616d25789.webp": "https://res.cloudinary.com/trw9psan/image/upload/v1797506825/gene-travel/destinations/2f07823f-503e-4568-b0a6-a5f616d25789.webp",
  "5f533d5f-8a7f-483f-85b0-26bee09fe562.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797506863/gene-travel/destinations/5f533d5f-8a7f-483f-85b0-26bee09fe562.avif",
  "a444120e-a84a-404e-9f84-89fe72f3dbc1.webp": "https://res.cloudinary.com/trw9psan/image/upload/v1797506866/gene-travel/destinations/a444120e-a84a-404e-9f84-89fe72f3dbc1.webp",
  "a7f38e9b-dcf2-4df8-ae07-09f6b3f8ae19.webp": "https://res.cloudinary.com/trw9psan/image/upload/v1797506869/gene-travel/destinations/a7f38e9b-dcf2-4df8-ae07-09f6b3f8ae19.jpg",
  "22d66e8b-1443-4f19-83db-a643cc4b6ce2.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797506960/gene-travel/destinations/22d66e8b-1443-4f19-83db-a643cc4b6ce2.jpg",
  "8e54826b-e462-4ffd-9529-b44d3cf21d88.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797506978/gene-travel/destinations/8e54826b-e462-4ffd-9529-b44d3cf21d88.jpg",
  "d22d9ba0-99a5-4d6c-af50-17fbcf7575e4.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797506881/gene-travel/destinations/d22d9ba0-99a5-4d6c-af50-17fbcf7575e4.jpg",
  "5392b375-c84e-4c38-ab87-84deff5c16a0.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797506873/gene-travel/destinations/5392b375-c84e-4c38-ab87-84deff5c16a0.jpg",
  "e641abf9-2424-49d4-aa44-df284a78649c.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797506877/gene-travel/destinations/e641abf9-2424-49d4-aa44-df284a78649c.jpg",
  "9a7e08bb-fb9a-4761-b186-7111825a8a4a.jfif": "/travel-art/sri-lanka-maldives",
  "57298c84-955e-43d2-8204-f815497d10c4.jpg": "/travel-art/greek-islands",
  "6787e23e-b47d-4ece-b1cf-88f09af31e41.webp": "https://res.cloudinary.com/trw9psan/image/upload/v1797506887/gene-travel/destinations/6787e23e-b47d-4ece-b1cf-88f09af31e41.webp",
  "47556aa5-cca2-4162-b23d-35d80b87ce44.avif": "https://res.cloudinary.com/trw9psan/image/upload/v1797506891/gene-travel/destinations/47556aa5-cca2-4162-b23d-35d80b87ce44.avif",
  "0bd8d23f-5ee6-4800-bc68-c67d8908636c.webp": "https://res.cloudinary.com/trw9psan/image/upload/v1797506894/gene-travel/destinations/0bd8d23f-5ee6-4800-bc68-c67d8908636c.webp",
  "0d75f6af-a1b6-46fc-a72a-55538e4c12da.avif": "https://res.cloudinary.com/trw9psan/image/upload/v1797506898/gene-travel/destinations/0d75f6af-a1b6-46fc-a72a-55538e4c12da.avif",
  "aa8c3026-a88e-4964-bfd4-4e3ce36bc15d.webp": "/travel-art/serbia",
  "79ce0a4d-b426-4796-85fb-b30995ad2b63.png": "https://res.cloudinary.com/trw9psan/image/upload/v1797506903/gene-travel/destinations/79ce0a4d-b426-4796-85fb-b30995ad2b63.png",
  "c1062a66-7451-4184-b660-e94ec2aed577.webp": "https://res.cloudinary.com/trw9psan/image/upload/v1797506907/gene-travel/destinations/c1062a66-7451-4184-b660-e94ec2aed577.webp",
  "9c8baa56-4dc9-40ac-8a84-85ec24e1353c.webp": "https://res.cloudinary.com/trw9psan/image/upload/v1797506913/gene-travel/destinations/9c8baa56-4dc9-40ac-8a84-85ec24e1353c.webp",
  "c2153674-28e1-4886-95c5-3540ca47ebc4.avif": "https://res.cloudinary.com/trw9psan/image/upload/v1797506917/gene-travel/destinations/c2153674-28e1-4886-95c5-3540ca47ebc4.avif",
  "0a30063b-ac72-42cf-b3f8-b6ae73a03164.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797506922/gene-travel/destinations/0a30063b-ac72-42cf-b3f8-b6ae73a03164.jpg",
  "bf47abf6-b3b9-4bda-92ce-cfea947e3b48.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797506927/gene-travel/destinations/bf47abf6-b3b9-4bda-92ce-cfea947e3b48.avif",
  "649ddcbd-5f5f-40bb-bcc5-c675340192ba.jpeg": "/travel-art/andorra",
  "22d04693-f52f-466a-963c-533262d228ad.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797506920/gene-travel/destinations/22d04693-f52f-466a-963c-533262d228ad.jpg",
  "6e390ee8-3e31-47bb-ad69-dfab7abec0cb.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797506923/gene-travel/destinations/6e390ee8-3e31-47bb-ad69-dfab7abec0cb.jpg",
  "53ad0817-2ef3-4608-8343-85e29f12582e.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797506925/gene-travel/destinations/53ad0817-2ef3-4608-8343-85e29f12582e.jpg",
  "1bcb7941-3dd4-4ee9-9e10-b00ea48c92b3.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797506929/gene-travel/destinations/1bcb7941-3dd4-4ee9-9e10-b00ea48c92b3.jpg",
  "99c63a66-ddb0-4f66-be08-89acbebc5454.webp": "/travel-art/balkan",
  "a46e3ab0-8301-40f0-8406-000a4b6e7060.jpg": "/travel-art/balkans-the-adriatic",
  "7c0241e8-477f-41ea-a5c2-ccfb88c80547.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797506944/gene-travel/destinations/7c0241e8-477f-41ea-a5c2-ccfb88c80547.jpg",
  "3bbb200e-9f8e-4a0a-be8f-c733a98385de.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797506936/gene-travel/destinations/3bbb200e-9f8e-4a0a-be8f-c733a98385de.jpg",
  "f09bce87-af08-4975-9323-069cf54e8cfb.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797506941/gene-travel/destinations/f09bce87-af08-4975-9323-069cf54e8cfb.jpg",
  "425ef297-479c-4887-974c-ab0ff02555ca.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797506947/gene-travel/destinations/425ef297-479c-4887-974c-ab0ff02555ca.jpg",
  "2edb5cf4-06ce-4b74-98b9-bbfc6f3b7aa7.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797506942/gene-travel/destinations/2edb5cf4-06ce-4b74-98b9-bbfc6f3b7aa7.jpg",
  "adbd5a4b-dfc8-43ef-9345-fef41bbd6e48.jpg": "/travel-art/explore-the-magic-of-sri-lanka-in-7-days",
  "9d2a43b9-2cc5-46e7-a9ef-bc258bb7748d.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797506957/gene-travel/destinations/9d2a43b9-2cc5-46e7-a9ef-bc258bb7748d.jpg",
  "32637dab-2907-459d-b333-4ce80bd4fe41.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797506952/gene-travel/destinations/32637dab-2907-459d-b333-4ce80bd4fe41.jpg",
  "073a9fb1-7de6-4d94-a9d4-61a33ab90bae.jpg": "/travel-art/rome",
  "3e994640-7832-4bc9-8915-d5444c994561.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797506955/gene-travel/destinations/3e994640-7832-4bc9-8915-d5444c994561.jpg",
  "5a2dae18-e9c9-4fdd-91fd-c471080d58e4.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797506959/gene-travel/offers/5a2dae18-e9c9-4fdd-91fd-c471080d58e4.jpg",
  "22f18a6a-e743-4149-9b0a-a1da976ef270.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797506962/gene-travel/offers/22f18a6a-e743-4149-9b0a-a1da976ef270.jpg",
  "c469fa08-8908-4db8-b2ca-38f1710769dc.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797506965/gene-travel/offers/c469fa08-8908-4db8-b2ca-38f1710769dc.jpg",
  "c30a4df3-69d9-43d1-bfbb-c032e2e4daf7.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797506970/gene-travel/offers/c30a4df3-69d9-43d1-bfbb-c032e2e4daf7.jpg",
  "51bf96d0-41c7-4aeb-9fec-24b378f30326.webp": "https://res.cloudinary.com/trw9psan/image/upload/v1797506974/gene-travel/events/51bf96d0-41c7-4aeb-9fec-24b378f30326.webp",
  "8604aac4-d246-4b02-9045-89ac32c0cfa7.jpeg": "https://res.cloudinary.com/trw9psan/image/upload/v1797506985/gene-travel/events/8604aac4-d246-4b02-9045-89ac32c0cfa7.jpg",
  "73672dd0-6b9c-4a58-b490-f6dac836eff3.avif": "https://res.cloudinary.com/trw9psan/image/upload/v1797506988/gene-travel/events/73672dd0-6b9c-4a58-b490-f6dac836eff3.avif",
  "dff44051-bf55-4c60-9e61-1e356c633865.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797506982/gene-travel/events/dff44051-bf55-4c60-9e61-1e356c633865.jpg",
  "82406e4d-0b20-495b-a8d8-604d4f922ecf.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797506976/gene-travel/events/82406e4d-0b20-495b-a8d8-604d4f922ecf.jpg",
  "fb640a9e-69d8-4fa3-b185-7b81d997c344.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797506980/gene-travel/events/fb640a9e-69d8-4fa3-b185-7b81d997c344.jpg",
  "3b3edffb-cf79-4fff-bff8-8114886eabd8.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797506983/gene-travel/events/3b3edffb-cf79-4fff-bff8-8114886eabd8.jpg",
  "c86c0f1f-2c2b-4324-9432-2e3c42f173f8.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797506986/gene-travel/events/c86c0f1f-2c2b-4324-9432-2e3c42f173f8.jpg",
  "ea543e30-214c-440f-9db3-730a9977d648.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797506989/gene-travel/ready-plans/ea543e30-214c-440f-9db3-730a9977d648.jpg",
  "39a10b53-75b3-42f2-9267-fc1f4cf97def.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797506992/gene-travel/ready-plans/39a10b53-75b3-42f2-9267-fc1f4cf97def.jpg",
  "8f71a5ef-25a0-402a-b86b-43f5d31f8186.jpg": "https://res.cloudinary.com/trw9psan/image/upload/v1797506995/gene-travel/ready-plans/8f71a5ef-25a0-402a-b86b-43f5d31f8186.jpg"
};

const source = "https://igqsznadqigliqpxjtez.supabase.co/storage/v1/object/public/";
const fallback = "/bg/home-hero-bottom-optimized.jpg";

const descriptions: Record<string,string> = {
  "relaxed-discovery-costa-tropical-its-golden-treasures": "Explore Spain’s Costa Tropical at a slower pace, from the beaches of Almuñécar to the whitewashed villages tucked into Granada’s hills.",
  "vietnam": "Plan an 11-day luxury journey through Vietnam with time for local food, historic streets and the quiet waterways beyond the cities.",
  "mera-peak-climbing": "Prepare for the Mera Peak climb in Nepal. Explore the high-altitude trek, acclimatization days and the approach to the Himalayan summit.",
  "margaret-river": "Spend six days on Western Australia’s southern coast, pairing the turquoise bays of Esperance with the forests and vineyards of Margaret River.",
  "sri-lanka": "Explore Sri Lanka’s island culture through ancient temples, hill country walks and wildlife encounters on this adventure tour.",
  "morocco": "Travel from Zagora to Erg Chigaga on a two-day private desert tour through southern Morocco’s palm valleys and Saharan dunes.",
  "7-day-comfortable-tanzania-safari": "Explore Tanzania on a seven-day safari with comfortable stays. Review the route from Kilimanjaro and see how each game drive fits into the week.",
  "las-vegas": "Plan a Las Vegas stay around the Strip’s evening shows, downtown’s neon signs and a day out among the sandstone cliffs of Red Rock Canyon.",
  "paris": "Explore Paris on foot from the banks of the Seine to the hilltop streets of Montmartre. Find time for museums, markets and neighbourhood cafés.",
  "sri-lanka-maldives": "Combine an active tour of Sri Lanka with a Maldives beach stay. Compare the rhythm of island sightseeing with quieter days by the lagoon.",
  "greek-islands": "Split five days between Paros and Santorini. Explore harbour villages, Cycladic beaches and the volcanic cliffs above the caldera.",
  "paros-naxos-santorini-milos": "Compare four Greek islands on one guided route, from the villages of Paros and Naxos to Santorini’s caldera and the rock formations of Milos.",
  "mykonos-santorini-athens": "Pair Athens’ historic centre with the windmills of Mykonos and Santorini’s cliffside villages on a three-stop Greek holiday.",
  "hanoi-ha-giang": "Ride northern Vietnam’s Ha Giang Loop by motorcycle, starting in Hanoi and pairing mountain passes with the waters of Ha Long Bay.",
  "thailand": "Travel from Bangkok to Koh Samui over 11 days. Pair temple visits and Thai street food with time on the Gulf of Thailand’s beaches.",
  "serbia": "Spend three days rafting the Tara and Drina rivers. Explore the canyon scenery and see how the white-water stretches fit into the trip.",
  "canada": "Plan a seven-day Canadian Rockies winter journey by rail from Vancouver, with snowy mountain scenery and time to explore the Rockies.",
  "vienna": "Follow the Danube from Vienna to Turnu Măgurele. Discover riverside towns and changing landscapes along this Central and Eastern European route.",
  "indonesia": "Paddle through Indonesia’s Komodo archipelago on a five-day kayaking adventure. Explore island coastlines and look for wildlife along the way.",
  "norway": "Plan a Norway holiday around steep fjord walls, mountain viewpoints and waterside villages. Explore the route and compare travel dates.",
  "peru": "Reach Machu Picchu on a seven-day Inca Jungle adventure combining mountain biking, rafting, zip lines and trekking in Peru.",
  "galapagos": "Explore the Galápagos over nine active days. Discover volcanic island trails, wildlife habitats and the marine life of Ecuador’s Pacific islands.",
  "andorra": "Hike, cycle and raft in Andorra. Plan an active Pyrenees holiday through mountain valleys and along fast-moving rivers.",
  "kathmandu": "Plan an Island Peak climb in Nepal’s Everest region. Review the trek through the Khumbu Valley and the ascent to the glaciated summit.",
  "europe": "See how a 14-day European tour fits city sightseeing, historic landmarks and travel between stops into a two-week holiday.",
  "serbia-bulgaria-north-macedonia-albania-montenegro-croatia-bosnia-and-herzegovina": "Cross seven Balkan countries in 14 days, from Serbia and Bulgaria through North Macedonia, Albania, Montenegro, Croatia and Bosnia and Herzegovina.",
  "croatian-eastern-delights": "Explore Croatia’s Adriatic coast alongside Eastern European highlights. Review the stops and travel days before planning your holiday.",
  "balkan": "Explore seven Balkan countries in a small group. Follow the route through historic towns, mountain landscapes and local communities.",
  "balkans-the-adriatic": "Visit seven UNESCO World Heritage sites on a journey across the Balkans and the Adriatic, with historic centres and coastal landmarks along the way.",
  "amazing-thailand-in-9-days": "Discover Thailand in nine days. Plan a mix of temple visits, street markets and regional food with time to explore between stops.",
  "new-zealand-north-to-south-island-adventure": "Travel from New Zealand’s North Island to the South Island. Compare volcanic landscapes, mountain lakes and outdoor adventures along the route.",
  "a-journey-china-with-yangtze-river-cruise-in-11-days-private-tour": "Explore China on a private 11-day tour that pairs landmark sightseeing with a cruise through the river landscapes of the Yangtze.",
  "8-days-and-7-nights-montenegro-cruise-tour": "Cruise Montenegro for eight days and seven nights, starting at Porto Montenegro. Explore the Bay of Kotor and the Adriatic shoreline.",
  "7-day-around-iceland-ring-road-sn-fellsnes": "Follow Iceland’s Ring Road and explore the Snæfellsnes Peninsula in seven days, taking in waterfalls, black-sand beaches and volcanic scenery.",
  "explore-the-magic-of-sri-lanka-in-7-days": "Spend seven days exploring Sri Lanka. Review the daily route, hotel options and cultural stops to plan a week on the island.",
  "new-york": "Plan a New York City break around Manhattan landmarks, museums, neighbourhood walks and skyline views from across the East River.",
  "london": "Discover London along the Thames, from Westminster to Tower Bridge. Plan a city break with markets, museums and West End shows.",
  "rome": "Walk through Rome from the Colosseum and Roman Forum to the fountains of the historic centre. Explore sightseeing options for your city break.",
  "all-dubai-tours-excursions": "Compare Dubai tours and excursions, from skyline viewpoints and waterfront sights to desert trips beyond the city.",
  "4-day-yoga-and-wellness-retreat-with-day-trips": "Balance four days of yoga and wellness sessions with local day trips. Review the retreat schedule and plan time to rest between excursions.",
  "6-days-surfing-with-lessons-and-stay-package": "Build your surfing skills over six days with lessons and accommodation in one package. Check the stay details and plan your time on the water."
};


// HEAD succeeds even during a quota restriction. Test a single byte of a public
// photo and cancel the stream if the origin ignores Range.
const storageOnline = unstable_cache(async () => {
  try {
    const response = await fetch(source + "destinations/2026/10/2f07823f-503e-4568-b0a6-a5f616d25789.webp", {
      method: "GET", headers: { Range: "bytes=0-0" }, cache: "no-store", signal: AbortSignal.timeout(2500),
    });
    await response.body?.cancel();
    return response.ok && response.headers.get("content-type")?.startsWith("image/") === true;
  } catch {
    return false;
  }
}, ["public-photo-storage-range-v2"], { revalidate: 900 });

export async function publishedMedia() {
  return resolveMedia(process.env.GENE_DISABLE_SUPABASE_PHOTOS !== "1" && await storageOnline());
}

export function resolveMedia(online: boolean) {
  function publicImage(url?: string | null, backup = fallback): string {
    if (!url) return backup;
    if (!url.startsWith(source)) return cdnImage(url) ?? url;
    const filename = url.split(/[?#]/)[0].split("/").pop() || "";
    if (url.startsWith(source + "ready-plans/") && Object.prototype.hasOwnProperty.call(planPhotos, filename)) {
      return planPhotos[filename];
    }
    if(Object.prototype.hasOwnProperty.call(localPhotos,filename)){
      // Next matches public files using encodeURI, including literal &, + and commas.
      const path = localPhotos[filename as keyof typeof localPhotos];
      return cdnImage(path) ?? encodeURI(path).replaceAll("#", "%23").replaceAll("?", "%3F");
    }
    const mirror = Object.prototype.hasOwnProperty.call(mirrors, filename) ? mirrors[filename] : undefined;
    if (mirror?.startsWith("https://")) return mirror;
    return online ? url : mirror || backup;
  }

  // A plan can have separate card and hero uploads. Prefer either real photo
  // over the illustration used during a storage outage.
  function planImage(first?: string | null, second?: string | null) {
    const candidates = [publicImage(first, ""), publicImage(second, "")];
    return candidates.find(src => src && !src.startsWith("/travel-art/")) ||
      candidates.find(Boolean) || fallback;
  }

  // Resolve nested gallery photos before itineraries are sent to the browser.
  // Preserve booking URLs, identifiers and text.
  function publicItinerary<T>(content: T, cover: string): T {
    return JSON.parse(JSON.stringify(content, function (key, value) {
      if (key === "publicHtml") return undefined; // unused editor snapshot with broken embedded images
      if (typeof value !== "string" || !value.startsWith(source) ||
          !/image|photo|thumbnail|preview|background|picture|gallery|^\d+$/i.test(key)) return value;
      const image = publicImage(value, key === "imageUrl" ? "" : cover);
      // Illustrations represent a plan, never a hotel or activity.
      return key === "imageUrl" && image.startsWith("/travel-art/") ? "" : image;
    }));
  }

  function publicListing<T extends {slug:string;title:string;imageUrl:string;iconUrl:string;description:string}>(record:T): T {
    const generic = /^A cinematic (destination card|event highlight)\b/i.test(record.description);
    const summary = Object.prototype.hasOwnProperty.call(descriptions,record.slug) ? descriptions[record.slug] : undefined;
    return {
      ...record,
      imageUrl: publicImage(record.imageUrl),
      iconUrl: publicImage(record.iconUrl, ""),
      description: generic ? summary || `Explore ${record.title} with Gene Travel. Review trip details, availability and booking options.` : record.description,
    };
  }
  return { publicImage, planImage, publicListing, publicItinerary };
}
