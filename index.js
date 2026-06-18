require('dotenv').config();

const {
    Client,
    GatewayIntentBits,
    Events,
    SlashCommandBuilder,
    REST,
    Routes,
    EmbedBuilder
} = require('discord.js');

// ---------------- CLIENT ----------------
const client = new Client({
    intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers]
});

// ---------------- CONFIG ----------------
const OWNER_ROLE = "Owner";
const CO_OWNER_ROLE = "Co-Owner";

const MEMBERS = "Members";
const CLAN_MEMBERS = "Clan Members";
const ELDER = "Elder";

// ---------------- COMMANDS ----------------
const commands = [
    new SlashCommandBuilder()
        .setName('guild')
        .setDescription('View guild stats'),

    new SlashCommandBuilder()
        .setName('promoteplayer')
        .setDescription('Promote a player')
        .addUserOption(opt =>
            opt.setName('user')
                .setDescription('Player')
                .setRequired(true)
        ),

    new SlashCommandBuilder()
        .setName('demoteplayer')
        .setDescription('Demote a player')
        .addUserOption(opt =>
            opt.setName('user')
                .setDescription('Player')
                .setRequired(true)
        ),

    new SlashCommandBuilder()
        .setName('announce')
        .setDescription('Send announcement')
        .addStringOption(opt =>
            opt.setName('message')
                .setDescription('Message')
                .setRequired(true)
        ),

    new SlashCommandBuilder()
        .setName('clear')
        .setDescription('Clear messages (10-100)')
        .addIntegerOption(opt =>
            opt.setName('amount')
                .setDescription('Amount')
                .setRequired(true)
        )
].map(c => c.toJSON());

// ---------------- REGISTER COMMANDS ----------------
const rest = new REST({ version: '10' }).setToken(process.env.TOKEN);

(async () => {
    try {
        console.log("Registering commands...");

        await rest.put(
            Routes.applicationGuildCommands(
                process.env.CLIENT_ID,
                process.env.GUILD_ID
            ),
            { body: commands }
        );

        console.log("Commands registered!");
    } catch (err) {
        console.error(err);
    }
})();

// ---------------- READY ----------------
client.once(Events.ClientReady, () => {
    console.log(`Logged in as ${client.user.tag}`);
});

// ---------------- HELPERS ----------------
function isOwner(member) {
    return member.roles.cache.some(r =>
        r.name === OWNER_ROLE || r.name === CO_OWNER_ROLE
    );
}

function getRoles(guild) {
    return {
        members: guild.roles.cache.find(r => r.name === MEMBERS),
        clan: guild.roles.cache.find(r => r.name === CLAN_MEMBERS),
        elder: guild.roles.cache.find(r => r.name === ELDER)
    };
}

function validateRoles(interaction, roles) {
    if (!roles.members || !roles.clan || !roles.elder) {
        interaction.reply({
            content: "❌ Missing roles: Members / Clan Members / Elder",
            flags: 64
        });
        return false;
    }
    return true;
}

// ---------------- COMMAND HANDLER ----------------
client.on(Events.InteractionCreate, async interaction => {

    if (!interaction.isChatInputCommand()) return;

    const guild = interaction.guild;
    const executor = interaction.member;

    const user = interaction.options.getUser('user');
    const target = user ? await guild.members.fetch(user.id) : null;

    const roles = getRoles(guild);

    // =================================================
    // GUILD (PUBLIC)
    // =================================================
    if (interaction.commandName === 'guild') {

        if (!validateRoles(interaction, roles)) return;

        return interaction.reply({
            embeds: [
                new EmbedBuilder()
                    .setTitle("🌱 Guild Stats")
                    .setColor(0x57F287)
                    .addFields(
                        { name: "Members", value: `${roles.members.members.size}`, inline: true },
                        { name: "Clan Members", value: `${roles.clan.members.size}`, inline: true },
                        { name: "Elders", value: `${roles.elder.members.size}`, inline: true }
                    )
            ]
        });
    }

    // =================================================
    // OWNER CHECK
    // =================================================
    if (!isOwner(executor)) {
        return interaction.reply({
            content: "❌ Owner / Co-Owner only.",
            flags: 64
        });
    }

    // =================================================
    // PROMOTE
    // =================================================
    if (interaction.commandName === 'promoteplayer') {

        if (!validateRoles(interaction, roles)) return;

        if (target.roles.cache.has(roles.members.id)) {
            await target.roles.remove(roles.members);
            await target.roles.add(roles.clan);
            return interaction.reply("⬆️ Promoted → Clan Members");
        }

        if (target.roles.cache.has(roles.clan.id)) {
            await target.roles.remove(roles.clan);
            await target.roles.add(roles.elder);
            return interaction.reply("⬆️ Promoted → Elder");
        }

        return interaction.reply("❌ Cannot promote");
    }

    // =================================================
    // DEMOTE
    // =================================================
    if (interaction.commandName === 'demoteplayer') {

        if (!validateRoles(interaction, roles)) return;

        if (target.roles.cache.has(roles.elder.id)) {
            await target.roles.remove(roles.elder);
            await target.roles.add(roles.clan);
            return interaction.reply("⬇️ Demoted → Clan Members");
        }

        if (target.roles.cache.has(roles.clan.id)) {
            await target.roles.remove(roles.clan);
            await target.roles.add(roles.members);
            return interaction.reply("⬇️ Demoted → Members");
        }

        return interaction.reply("❌ Cannot demote");
    }

    // =================================================
    // ANNOUNCE
    // =================================================
    if (interaction.commandName === 'announce') {

        const message = interaction.options.getString('message');

        await interaction.channel.send({
            embeds: [
                new EmbedBuilder()
                    .setTitle("📢 Announcement")
                    .setDescription(message)
                    .setColor(0xFFD700)
            ]
        });

        return interaction.reply({
            content: "✅ Sent",
            flags: 64
        });
    }

    // =================================================
    // CLEAR
    // =================================================
    if (interaction.commandName === 'clear') {

        const amount = interaction.options.getInteger('amount');

        if (amount < 10 || amount > 100) {
            return interaction.reply({
                content: "❌ Must be 10–100 messages",
                flags: 64
            });
        }

        const deleted = await interaction.channel.bulkDelete(amount, true);

        return interaction.reply({
            content: `🧹 Deleted ${deleted.size} messages`,
            flags: 64
        });
    }
});

// ---------------- LOGIN ----------------
client.login(process.env.TOKEN);