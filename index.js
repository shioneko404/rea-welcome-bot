'use strict';

require('dotenv').config();
// 魔女聊天的共用設定（Gemini 金鑰等）放在另一個檔案，.env 的 WITCH_CHAT_ENV 指向它
if (process.env.WITCH_CHAT_ENV) require('dotenv').config({ path: process.env.WITCH_CHAT_ENV });
const {
  Client,
  GatewayIntentBits,
  Partials,
  EmbedBuilder,
  ActivityType,
  SlashCommandBuilder,
  PermissionsBitField,
  ChannelType,
  PermissionFlagsBits,
  InteractionContextType,
  REST,
  Routes,
} = require('discord.js');
const config = require('./config.json');
const { getGuildConfig, setGuildConfig } = require('./lib/guildStore');

const { createWitchChat } = require('./lib/witchChat');

// 魔女聊天：有填 Gemini 金鑰才要求 GuildMessages＋MessageContent（被 @ 或回覆時讀對話）
const chatOn = Boolean(process.env.GEMINI_CHAT_API_KEY);
const client = new Client({
  // GuildMembers 是特權 intent，必須在 Developer Portal 開啟「Server Members
  // Intent」，否則收不到 guildMemberAdd 事件（歡迎功能會靜默失效）。
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers, ...(chatOn ? [GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent] : [])],
  partials: [Partials.GuildMember],
});
const chat = createWitchChat(client, { dir: __dirname });

// presence 改在 ready 後主動設定（而非建構式內）— 建構式的 presence 偶爾會
// 在初次 IDENTIFY 時被忽略，導致 bot 明明連線正常卻顯示離線。
function applyPresence() {
  try {
    client.user?.setPresence({
      status: 'online',
      activities: [{ name: '入群引導 · 看公告', type: ActivityType.Watching }],
    });
  } catch (err) {
    console.error('setPresence failed:', err.message);
  }
}

// 每伺服器的頻道設定——優先用該伺服器透過 /welcome-setup 存下來的設定。
// config.json 裡的舊值只給「最早部署的那個伺服器」用（判斷方式：舊的歡迎頻道
// 屬於這個伺服器），其他伺服器沒設定就是沒設定，不會借用別人伺服器的頻道。
function resolveChannels(guildId) {
  const perGuild = getGuildConfig(guildId);
  const legacyCh = config.welcomeChannelId
    ? client.channels.cache.get(config.welcomeChannelId)
    : null;
  const legacy = legacyCh && legacyCh.guildId === guildId ? config : {};
  return {
    disabled: Boolean(perGuild.welcomeDisabled),
    welcomeChannelId: perGuild.welcomeChannelId || legacy.welcomeChannelId || '',
    announcementChannelId:
      perGuild.announcementChannelId || legacy.announcementChannelId || '',
    rolesChannelId: perGuild.rolesChannelId || legacy.rolesChannelId || '',
  };
}

// 從設定檔的訊息池隨機挑一則（相容舊的單一 welcomeMessage 欄位）。
function pickWelcomeTemplate() {
  const pool =
    Array.isArray(config.welcomeMessages) && config.welcomeMessages.length > 0
      ? config.welcomeMessages
      : [config.welcomeMessage].filter(Boolean);
  if (pool.length === 0) return '';
  return pool[Math.floor(Math.random() * pool.length)];
}

// 把設定檔的 {佔位符} 換成實際內容。
function renderWelcome(member, channels) {
  return pickWelcomeTemplate()
    .replace(/{member}/g, `<@${member.id}>`)
    .replace(/{guild}/g, member.guild.name)
    // 沒設定公告/身分組頻道的伺服器，改成純文字，不會出現壞掉的頻道標記
    .replace(
      /{announcement}/g,
      channels.announcementChannelId ? `<#${channels.announcementChannelId}>` : '公告頻道'
    )
    .replace(
      /{roles}/g,
      channels.rolesChannelId ? `<#${channels.rolesChannelId}>` : '身分組頻道'
    );
}

client.on('guildMemberAdd', async (member) => {
  try {
    const channels = resolveChannels(member.guild.id);
    if (channels.disabled) return;
    if (!channels.welcomeChannelId) {
      console.error(
        `伺服器 ${member.guild.id} 還沒設定歡迎頻道，用 /welcome-setup 設定`
      );
      return;
    }

    const channel = await member.guild.channels
      .fetch(channels.welcomeChannelId)
      .catch(() => null);
    if (!channel?.isTextBased()) {
      console.error(
        `找不到歡迎頻道或型別錯誤：${channels.welcomeChannelId}`
      );
      return;
    }

    const embed = new EmbedBuilder()
      .setColor(Number(config.welcomeColor))
      .setTitle(config.welcomeTitle)
      .setDescription(renderWelcome(member, channels));

    // content 帶 mention 讓新人真的收到通知（embed 內的 mention 不會推播）。
    await channel.send({ content: `<@${member.id}>`, embeds: [embed] });
  } catch (err) {
    console.error('guildMemberAdd handler error:', err);
  }
});

// --- slash commands ----------------------------------------------------------
const commands = [
  new SlashCommandBuilder()
    .setName('welcome-setup')
    .setDescription('設定這個伺服器的歡迎/公告/身分組頻道（需要管理伺服器權限）')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .setContexts(InteractionContextType.Guild)
    .addChannelOption((o) =>
      o
        .setName('歡迎頻道')
        .setDescription('新成員加入時發歡迎訊息的頻道')
        .addChannelTypes(ChannelType.GuildText)
        .setRequired(false)
    )
    .addChannelOption((o) =>
      o
        .setName('公告頻道')
        .setDescription('歡迎訊息裡引導看公告的頻道')
        .addChannelTypes(ChannelType.GuildText)
        .setRequired(false)
    )
    .addChannelOption((o) =>
      o
        .setName('身分組頻道')
        .setDescription('歡迎訊息裡引導領身分組的頻道')
        .addChannelTypes(ChannelType.GuildText)
        .setRequired(false)
    )
    .addBooleanOption((o) =>
      o
        .setName('停用歡迎')
        .setDescription('選「True」= 不再發歡迎訊息；選「False」= 重新開啟')
        .setRequired(false)
    ),
  new SlashCommandBuilder()
    .setName('welcome-status')
    .setDescription('查看這個伺服器目前的歡迎設定')
    .setContexts(InteractionContextType.Guild),
];

async function registerCommands() {
  try {
    const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);
    await rest.put(Routes.applicationCommands(process.env.CLIENT_ID), {
      body: commands.map((c) => c.toJSON()),
    });
    console.log('已註冊斜線指令：/welcome-setup /welcome-status');
  } catch (err) {
    console.error('註冊指令失敗：', err.message);
  }
}

function isAdmin(member) {
  return Boolean(
    member?.permissions?.has(PermissionsBitField.Flags.ManageGuild)
  );
}

client.on('interactionCreate', async (interaction) => {
  if (!interaction.isChatInputCommand()) return;
  if (!interaction.guildId) return;

  try {
    if (interaction.commandName === 'welcome-setup') {
      if (!isAdmin(interaction.member)) {
        return interaction.reply({
          content: '這個指令需要「管理伺服器」權限才能使用。',
          ephemeral: true,
        });
      }
      const welcome = interaction.options.getChannel('歡迎頻道');
      const announcement = interaction.options.getChannel('公告頻道');
      const roles = interaction.options.getChannel('身分組頻道');
      const disable = interaction.options.getBoolean('停用歡迎');

      if (!welcome && !announcement && !roles && disable === null) {
        return interaction.reply({
          content: '至少要指定一個頻道（或選擇停用歡迎）才能設定哦。',
          ephemeral: true,
        });
      }

      if (welcome) {
        const perms = welcome.permissionsFor(interaction.guild.members.me);
        const missing = [
          [PermissionFlagsBits.ViewChannel, '檢視頻道'],
          [PermissionFlagsBits.SendMessages, '傳送訊息'],
          [PermissionFlagsBits.EmbedLinks, '嵌入連結'],
        ]
          .filter(([p]) => !perms?.has(p))
          .map(([, n]) => n);
        if (missing.length > 0) {
          return interaction.reply({
            content: `我在 ${welcome} 缺少這些權限：${missing.join('、')}。請先調整頻道權限再設定一次。`,
            ephemeral: true,
          });
        }
      }

      const patch = {};
      if (disable !== null) patch.welcomeDisabled = disable;
      else if (welcome) patch.welcomeDisabled = false;
      if (welcome) patch.welcomeChannelId = welcome.id;
      if (announcement) patch.announcementChannelId = announcement.id;
      if (roles) patch.rolesChannelId = roles.id;
      setGuildConfig(interaction.guildId, patch);
      const saved = resolveChannels(interaction.guildId);

      const lines = [
        saved.disabled
          ? '歡迎訊息：⛔ 已停用'
          : saved.welcomeChannelId
            ? `歡迎頻道：<#${saved.welcomeChannelId}>`
            : '歡迎頻道：尚未設定',
        saved.announcementChannelId
          ? `公告頻道：<#${saved.announcementChannelId}>`
          : '公告頻道：尚未設定',
        saved.rolesChannelId
          ? `身分組頻道：<#${saved.rolesChannelId}>`
          : '身分組頻道：尚未設定',
      ];
      return interaction.reply({
        content: `✅ 設定已更新：\n${lines.join('\n')}`,
        ephemeral: true,
      });
    }

    if (interaction.commandName === 'welcome-status') {
      const channels = resolveChannels(interaction.guildId);
      const lines = [
        channels.disabled
          ? '歡迎訊息：⛔ 已停用'
          : channels.welcomeChannelId
          ? `歡迎頻道：<#${channels.welcomeChannelId}>`
          : '歡迎頻道：尚未設定',
        channels.announcementChannelId
          ? `公告頻道：<#${channels.announcementChannelId}>`
          : '公告頻道：尚未設定',
        channels.rolesChannelId
          ? `身分組頻道：<#${channels.rolesChannelId}>`
          : '身分組頻道：尚未設定',
      ];
      return interaction.reply({
        content: `目前設定：\n${lines.join('\n')}\n用 /welcome-setup 可以更新。`,
        ephemeral: true,
      });
    }
  } catch (err) {
    console.error('interaction handler error:', err);
  }
});

// --- 魔女聊天（只在開放的伺服器、被 @ 或被回覆時）------------------------------
client.on('messageCreate', (message) => {
  chat.handle(message);
});

client.once('clientReady', async () => {
  console.log(`蓮見蕾雅 已登入：${client.user.tag}`);
  // 登入後主動設一次 presence（建構式內設定偶爾在初次 IDENTIFY 被忽略）。
  applyPresence();
  await registerCommands();
});

client.login(process.env.DISCORD_TOKEN);
