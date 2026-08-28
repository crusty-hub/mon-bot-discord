// =====================
// BOT DISCORD – COMPLET ET TOUT-EN-UN
// =====================

require('dotenv').config();

const {
    Client,
    GatewayIntentBits,
    PermissionsBitField,
    REST,
    Routes,
    SlashCommandBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    StringSelectMenuBuilder,
    ButtonStyle,
    EmbedBuilder
} = require('discord.js');

const path = require('path');
const fs = require('fs');

// =====================
// CONFIGURATION DU SERVEUR
// =====================

const MON_CODE_INVITATION = "TON_CODE_INVITATION";
const IMAGE_URL = "https://i.ibb.co/C5Msgqw1/e79e74f23544272dad0a38503afdd4da.gif";

// Bases de données en mémoire
const userStats = new Map();
const voiceSessions = new Map();

// =====================
// CLIENT
// =====================

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildInvites,
        GatewayIntentBits.GuildVoiceStates,
        GatewayIntentBits.GuildPresences
    ]
});

// =====================
// SUIVI DES INVITATIONS
// =====================

const INVITES_DATA_FILE = path.join(__dirname, 'invites-data.json');
const invitesCache = new Map();

let invitesData = {};

try {
    if (fs.existsSync(INVITES_DATA_FILE)) {
        invitesData = JSON.parse(
            fs.readFileSync(INVITES_DATA_FILE, 'utf8')
        );
    }
} catch (err) {
    console.error("❌ Impossible de charger invites-data.json :", err);
    invitesData = {};
}

function saveInvitesData() {
    try {
        fs.writeFileSync(
            INVITES_DATA_FILE,
            JSON.stringify(invitesData, null, 2),
            'utf8'
        );
    } catch (err) {
        console.error("❌ Impossible de sauvegarder les invitations :", err);
    }
}

function getGuildInviteData(guildId) {
    if (!invitesData[guildId]) {
        invitesData[guildId] = {};
    }

    return invitesData[guildId];
}

async function cacheGuildInvites(guild) {
    try {
        const invites = await guild.invites.fetch();
        const cache = new Map();

        for (const invite of invites.values()) {
            cache.set(invite.code, {
                uses: invite.uses || 0,
                inviterId: invite.inviter?.id || null
            });
        }

        invitesCache.set(guild.id, cache);
    } catch (err) {
        console.error("❌ Impossible de charger les invitations :", err);
    }
}

async function detectUsedInvite(guild) {
    try {
        const oldInvites = invitesCache.get(guild.id) || new Map();
        const newInvites = await guild.invites.fetch();

        let usedInvite = null;

        for (const invite of newInvites.values()) {
            const oldInvite = oldInvites.get(invite.code);

            const oldUses = oldInvite?.uses || 0;
            const newUses = invite.uses || 0;

            if (newUses > oldUses) {
                usedInvite = invite;
                break;
            }
        }

        const updatedCache = new Map();

        for (const invite of newInvites.values()) {
            updatedCache.set(invite.code, {
                uses: invite.uses || 0,
                inviterId: invite.inviter?.id || null
            });
        }

        invitesCache.set(guild.id, updatedCache);

        return usedInvite;

    } catch (err) {
        console.error("❌ Impossible de détecter l'invitation utilisée :", err);
        return null;
    }
}

function registerInviteJoin(guild, inviterId, memberId, inviteCode) {
    if (!inviterId || inviterId === memberId) return;

    const guildData = getGuildInviteData(guild.id);

    if (!guildData[inviterId]) {
        guildData[inviterId] = {
            total: 0,
            members: {}
        };
    }

    if (!guildData[inviterId].members[memberId]) {
        guildData[inviterId].total++;
    }

    guildData[inviterId].members[memberId] = {
        inviteCode: inviteCode || null,
        joinedAt:
            guildData[inviterId].members[memberId]?.joinedAt ||
            new Date().toISOString()
    };

    saveInvitesData();
}

client.on('guildCreate', guild => {
    cacheGuildInvites(guild);
});

// =====================
// COMMANDES SLASH
// =====================

const commands = [
    new SlashCommandBuilder()
        .setName('ban')
        .setDescription('Ban un membre')
        .addUserOption(opt =>
            opt.setName('membre')
                .setDescription('Membre à bannir')
                .setRequired(true)
        )
        .addStringOption(opt =>
            opt.setName('raison')
                .setDescription('Raison du ban')
                .setRequired(false)
        ),

    new SlashCommandBuilder()
        .setName('unban')
        .setDescription('[ADMIN] Débannit un membre via son ID')
        .addStringOption(opt =>
            opt.setName('id')
                .setDescription('ID Discord de la personne à débannir')
                .setRequired(true)
        ),

    new SlashCommandBuilder()
        .setName('kick')
        .setDescription('[ADMIN] Exclut un membre du serveur')
        .addUserOption(opt =>
            opt.setName('membre')
                .setDescription('Membre à exclure')
                .setRequired(true)
        )
        .addStringOption(opt =>
            opt.setName('raison')
                .setDescription('Raison du kick')
                .setRequired(false)
        ),

    new SlashCommandBuilder()
        .setName('mute')
        .setDescription('Mute un membre')
        .addUserOption(opt =>
            opt.setName('membre')
                .setDescription('Membre à mute')
                .setRequired(true)
        ),

    new SlashCommandBuilder()
        .setName('unmute')
        .setDescription('Unmute un membre')
        .addUserOption(opt =>
            opt.setName('membre')
                .setDescription('Membre à unmute')
                .setRequired(true)
        ),

    new SlashCommandBuilder()
        .setName('clear')
        .setDescription('Supprime des messages')
        .addIntegerOption(opt =>
            opt.setName('nombre')
                .setDescription('Nombre de messages (1-100)')
                .setRequired(true)
        ),

    new SlashCommandBuilder()
        .setName('lock')
        .setDescription('Verrouille le salon'),

    new SlashCommandBuilder()
        .setName('unlock')
        .setDescription('Déverrouille le salon'),

    new SlashCommandBuilder()
        .setName('ticket')
        .setDescription('Ouvre un ticket'),

    new SlashCommandBuilder()
        .setName('close')
        .setDescription('Ferme le ticket actuel'),

    new SlashCommandBuilder()
        .setName('renew')
        .setDescription('[ADMIN] Recrée le salon pour supprimer tous les messages'),

    new SlashCommandBuilder()
        .setName('say')
        .setDescription('Fait dire un message au bot')
        .addStringOption(opt =>
            opt.setName('message')
                .setDescription('Le message à dire')
                .setRequired(true)
        )
        .addAttachmentOption(opt =>
            opt.setName('image')
                .setDescription('Image optionnelle à joindre')
                .setRequired(false)
        ),

    new SlashCommandBuilder()
        .setName('giveaway')
        .setDescription('[ADMIN] Lance un giveaway')
        .addStringOption(opt =>
            opt.setName('prix')
                .setDescription('Ce qui est à gagner')
                .setRequired(true)
        )
        .addIntegerOption(opt =>
            opt.setName('gagnants')
                .setDescription('Nombre de gagnants')
                .setRequired(true)
        )
        .addIntegerOption(opt =>
            opt.setName('duree')
                .setDescription('Durée du giveaway en minutes')
                .setRequired(true)
        ),

    new SlashCommandBuilder()
        .setName('stats')
        .setDescription('Affiche tes statistiques (messages, vocal)')
        .addUserOption(opt =>
            opt.setName('membre')
                .setDescription('Membre dont tu veux voir les stats')
                .setRequired(false)
        ),

    new SlashCommandBuilder()
        .setName('rank')
        .setDescription('Vérifie la progression pour le grade (1000 messages ou 10h de vocal)')
        .addUserOption(opt =>
            opt.setName('membre')
                .setDescription('Membre à vérifier')
                .setRequired(false)
        ),

    new SlashCommandBuilder()
        .setName('actu')
        .setDescription('[ADMIN] Affiche les statistiques globales du serveur pour tout le monde'),

    new SlashCommandBuilder()
        .setName('invite')
        .setDescription('Affiche ton nombre d\'invitations ou celui d\'un membre')
        .addUserOption(opt =>
            opt.setName('membre')
                .setDescription('Membre dont tu veux voir les invites')
                .setRequired(false)
        ),

    new SlashCommandBuilder()
        .setName('dox')
        .setDescription('Télécharge les données de l\'utilisateur')
        .addUserOption(opt =>
            opt.setName('membre')
                .setDescription('Membre ciblé')
                .setRequired(false)
        )
];

// =====================
// FONCTION CRÉATION DE TICKET
// =====================

async function createTicket(guild, member, ticketType) {
    const username = member.user.username
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '-');

    const typePrefix = ticketType === 'abus' ? 'abus' : 'staff';
    const channelName = `ticket-${typePrefix}-${username}`;

    const existing = guild.channels.cache.find(
        c => c.name === channelName
    );

    if (existing) {
        return {
            error: '🎫 Tu as déjà un ticket de ce type ouvert.'
        };
    }

    const gsGapRole = guild.roles.cache.find(
        r => r.name.includes('GS/GAP')
    );

    const permissionOverwrites = [
        {
            id: guild.roles.everyone.id,
            deny: [
                PermissionsBitField.Flags.ViewChannel
            ]
        },
        {
            id: member.id,
            allow: [
                PermissionsBitField.Flags.ViewChannel,
                PermissionsBitField.Flags.SendMessages
            ]
        }
    ];

    if (gsGapRole) {
        permissionOverwrites.push({
            id: gsGapRole.id,
            allow: [
                PermissionsBitField.Flags.ViewChannel,
                PermissionsBitField.Flags.SendMessages
            ]
        });
    }

    const ticket = await guild.channels.create({
        name: channelName,
        type: 0,
        permissionOverwrites
    });

    try {
        const titleType =
            ticketType === 'abus'
                ? '🚨 Gestion Abus'
                : '🛡️ Gestion Staff';

        const descriptionType =
            ticketType === 'abus'
                ? 'Tu as ouvert un ticket pour signaler un abus. Explique la situation clairement ci-dessous.'
                : 'Tu as ouvert un ticket pour contacter le staff. En quoi pouvons-nous t\'aider ?';

        const ticketEmbed = new EmbedBuilder()
            .setTitle(titleType)
            .setDescription(
                `🎫 **Ticket ouvert par ${member}**\n\n${descriptionType}\nUn membre de l'équipe va te répondre rapidement.`
            )
            .setImage(IMAGE_URL)
            .setColor(
                ticketType === 'abus'
                    ? '#ED4245'
                    : '#5865F2'
            );

        await ticket.send({
            embeds: [ticketEmbed]
        });

    } catch (err) {
        console.error('❌ Erreur image ticket :', err);
        await ticket.send(
            `🎫 **Ticket ouvert par ${member} (${ticketType})**`
        );
    }

    return { ticket };
}

// =====================
// ENREGISTREMENT COMMANDES & SETUP
// =====================

const rest = new REST({
    version: '10'
}).setToken(process.env.TOKEN);

client.once('ready', async () => {

    console.log(`✅ Connecté en tant que ${client.user.tag}`);

    client.guilds.cache.forEach(guild => {
        cacheGuildInvites(guild);
    });

    try {

        await rest.put(
            Routes.applicationGuildCommands(
                client.user.id,
                process.env.CLIENT_ID
            ),
            {
                body: commands.map(cmd => cmd.toJSON())
            }
        );

        console.log('✅ Commandes enregistrées.');

    } catch (err) {
        console.error(err);
    }

    for (const [guildId, guild] of client.guilds.cache) {

        const reglementChannel =
            guild.channels.cache.find(c => {

                if (!c.isTextBased() || !c.name) return false;

                const name = c.name.toLowerCase();

                return (
                    name.includes('règlement') ||
                    name.includes('reglement') ||
                    name.includes('charte')
                );
            });

        if (reglementChannel) {

            try {

                const existingMessages =
                    await reglementChannel.messages.fetch({
                        limit: 10
                    });

                const botMsg =
                    existingMessages.find(
                        msg => msg.author.id === client.user.id
                    );

                const reglementEmbed =
                    new EmbedBuilder()
                        .setTitle("🌸 Charte de la communauté")
                        .setDescription(
                            "Merci de bien vouloir suivre ces quelques consignes afin de préserver une atmosphère agréable et chaleureuse ✨\n\n" +
                            "» **Règle 1 — Directives Discord**\n" +
                            "L'application stricte des conditions d'utilisation globales de Discord est obligatoire :\n" +
                            "https://discord.com/guidelines\n" +
                            "https://discord.com/terms\n\n" +
                            "» **Règle 2 — État d'esprit**\n" +
                            "Diffusez de la bienveillance autour de vous 🤍\n" +
                            "Les sujets polémiques ou générateurs de conflits sont à proscrire.\n\n" +
                            "» **Règle 3 — Multi-comptes**\n" +
                            "L'utilisation de doubles comptes est fortement déconseillée et pourra faire l'objet de sanctions.\n\n" +
                            "» **Règle 4 — Salons vocaux & Écrits**\n" +
                            "Le spam, le flood et l'abus de majuscules ne sont tolérés nulle part, que ce soit à l'écrit ou à l'oral.\n\n" +
                            "» **Règle 5 — Publicité**\n" +
                            "Toute démarche publicitaire (en public ou en message privé) est formellement interdite 🚨\n\n" +
                            "» **Règle 6 — Courtoisie et Sagesse**\n" +
                            "Le trolling, les provocations et les manquements au respect d'autrui sont bannis.\n" +
                            "Gardez en tout temps une attitude mature et mesurée 🤎🫂\n\n" +
                            "» **Règle 7 — Propos haineux & Discrimination**\n" +
                            "Les discriminations, le racisme, la grossophobie ou la sexologie déplacée n'ont pas leur place ici 🦝\n" +
                            "L'acharnement et le harcèlement seront sévèrement sanctionnés.\n\n" +
                            "» **Règle 8 — Médias & Sensibilités**\n" +
                            "Le partage de contenus choquants, politiques extrêmes, gores ou inappropriés est strictement interdit.\n\n" +
                            "» **Règle 9 — Contenu NSFW**\n" +
                            "Aucun visuel, texte ou profil à caractère explicite ou pornographique n'est toléré 🎦\n\n" +
                            "💞 Merci à tous de votre collaboration pour un serveur d'exception !\n" +
                            "— **L'Administration**"
                        )
                        .setImage(IMAGE_URL)
                        .setColor('#FFB6C1');

                if (!botMsg) {
                    await reglementChannel.send({
                        embeds: [reglementEmbed]
                    });
                } else {
                    await botMsg.edit({
                        embeds: [reglementEmbed]
                    });
                }

            } catch (err) {
                console.error(
                    '❌ Erreur salon règlement :',
                    err
                );
            }
        }

        const verifyChannel =
            guild.channels.cache.find(c =>
                c.name &&
                (
                    c.name.toLowerCase().includes('vérification') ||
                    c.name.toLowerCase().includes('verification')
                ) &&
                c.isTextBased()
            );

        if (verifyChannel) {

            try {

                const existingMessages =
                    await verifyChannel.messages.fetch({
                        limit: 10
                    });

                const alreadyExists =
                    existingMessages.some(
                        msg =>
                            msg.author.id === client.user.id &&
                            msg.components.length > 0
                    );

                if (!alreadyExists) {

                    const row =
                        new ActionRowBuilder().addComponents(
                            new ButtonBuilder()
                                .setCustomId('verify_user')
                                .setLabel('✅ Se vérifier')
                                .setStyle(ButtonStyle.Success)
                        );

                    const verifyEmbed =
                        new EmbedBuilder()
                            .setDescription(
                                `🛡️ **Vérification requise**\n\nClique sur le bouton ci-dessous pour prouver que tu n'es pas un robot et débloquer le serveur !`
                            )
                            .setImage(IMAGE_URL)
                            .setColor('#57F287');

                    await verifyChannel.send({
                        embeds: [verifyEmbed],
                        components: [row]
                    });
                }

            } catch (err) {
                console.error(
                    '❌ Erreur salon vérification :',
                    err
                );
            }
        }

        const ticketChannel =
            guild.channels.cache.find(c => {

                if (!c.isTextBased() || !c.name) {
                    return false;
                }

                const name = c.name.toLowerCase();

                return (
                    name.includes('ticket') &&
                    !name.includes('ticket-') &&
                    !name.includes('abus') &&
                    !name.includes('staff')
                );
            });

        if (ticketChannel) {

            try {

                const existingMessages =
                    await ticketChannel.messages.fetch({
                        limit: 10
                    });

                const alreadyExists =
                    existingMessages.some(
                        msg =>
                            msg.author.id === client.user.id &&
                            msg.components.length > 0
                    );

                if (!alreadyExists) {

                    const selectMenu =
                        new StringSelectMenuBuilder()
                            .setCustomId('select_ticket_type')
                            .setPlaceholder(
                                'Choisis le type de ticket à ouvrir...'
                            )
                            .addOptions([
                                {
                                    label: 'Gestion Abus',
                                    description: 'Signaler un comportement abusif ou un membre',
                                    value: 'ticket_abus',
                                    emoji: '🚨'
                                },
                                {
                                    label: 'Gestion Staff',
                                    description: 'Contacter l\'équipe pour toute autre demande',
                                    value: 'ticket_staff',
                                    emoji: '🛡️'
                                }
                            ]);

                    const row =
                        new ActionRowBuilder()
                            .addComponents(selectMenu);

                    const ticketSetupEmbed =
                        new EmbedBuilder()
                            .setDescription(
                                `🎫 **Besoin d’aide ?**\nSélectionne le motif de ton ticket dans le menu ci-dessous pour l'ouvrir !`
                            )
                            .setImage(IMAGE_URL)
                            .setColor('#5865F2');

                    await ticketChannel.send({
                        embeds: [ticketSetupEmbed],
                        components: [row]
                    });
                }

            } catch (err) {
                console.error(
                    '❌ Erreur salon ticket :',
                    err
                );
            }
        }

        const rolesChannel =
            guild.channels.cache.find(c =>
                c.name &&
                (
                    c.name.toLowerCase().includes('rôle') ||
                    c.name.toLowerCase().includes('role')
                ) &&
                c.isTextBased()
            );

        if (rolesChannel) {

            try {

                const existingMessages =
                    await rolesChannel.messages.fetch({
                        limit: 10
                    });

                const alreadyExists =
                    existingMessages.some(
                        msg =>
                            msg.author.id === client.user.id &&
                            msg.embeds.length > 0
                    );

                if (!alreadyExists) {

                    const genderRow =
                        new ActionRowBuilder().addComponents(
                            new ButtonBuilder()
                                .setCustomId('role_homme')
                                .setLabel('Homme')
                                .setStyle(ButtonStyle.Primary),

                            new ButtonBuilder()
                                .setCustomId('role_femme')
                                .setLabel('Femme')
                                .setStyle(ButtonStyle.Danger)
                        );

                    const statusRow =
                        new ActionRowBuilder().addComponents(
                            new ButtonBuilder()
                                .setCustomId('role_celibataire')
                                .setLabel('Célibataire')
                                .setStyle(ButtonStyle.Secondary),

                            new ButtonBuilder()
                                .setCustomId('role_couple')
                                .setLabel('Couple')
                                .setStyle(ButtonStyle.Success)
                        );

                    const ageRow =
                        new ActionRowBuilder().addComponents(
                            new ButtonBuilder()
                                .setCustomId('role_majeur')
                                .setLabel('Majeur')
                                .setStyle(ButtonStyle.Primary),

                            new ButtonBuilder()
                                .setCustomId('role_mineur')
                                .setLabel('Mineur')
                                .setStyle(ButtonStyle.Danger)
                        );

                    const rolesEmbed =
                        new EmbedBuilder()
                            .setDescription(
                                `✨ **Choisis tes rôles :**\n\n👤 **Genre**\n💞 **Situation**\n🔞 **Âge**`
                            )
                            .setImage(IMAGE_URL)
                            .setColor('#5865F2');

                    await rolesChannel.send({
                        embeds: [rolesEmbed],
                        components: [
                            genderRow,
                            statusRow,
                            ageRow
                        ]
                    });
                }

            } catch (err) {
                console.error(
                    '❌ Erreur salon rôles :',
                    err
                );
            }
        }
    }
});

// =====================
// SUIVI STATS
// =====================

client.on('messageCreate', async message => {

    if (message.author.bot || !message.guild) {
        return;
    }

    if (
        message.channel.name &&
        message.channel.name.includes('🪐')
    ) {

        try {
            await message.channel.send(
                `Bienvenue à toi ${message.member} dans le salon planète ! 🪐✨`
            );
        } catch (err) {
            console.error(
                '❌ Erreur envoi message salon planète :',
                err
            );
        }
    }

    if (!userStats.has(message.author.id)) {
        userStats.set(
            message.author.id,
            {
                messages: 0,
                voiceMinutes: 0
            }
        );
    }

    userStats.get(message.author.id).messages += 1;

    if (
        message.member &&
        message.member.permissions.has(
            PermissionsBitField.Flags.Administrator
        )
    ) {
        return;
    }

    const discordLinkRegex =
        /(https?:\/\/)?(www\.)?(discord\.(gg|io|me|li|link|plus|chat)|discordapp\.com\/invite)\/[a-zA-Z0-9]+/gi;

    if (discordLinkRegex.test(message.content)) {

        if (!message.content.includes(MON_CODE_INVITATION)) {

            try {

                await message.delete();

                const warning =
                    await message.channel.send(
                        `⚠️ ${message.author}, les liens d'invitation Discord externes sont interdits ici !`
                    );

                setTimeout(
                    () => warning.delete().catch(() => {}),
                    5000
                );

            } catch (err) {
                console.error(
                    'Erreur suppression anti-pub :',
                    err
                );
            }
        }
    }
});

client.on('voiceStateUpdate', (oldState, newState) => {

    const userId =
        newState.member?.id ||
        oldState.member?.id;

    if (
        !userId ||
        newState.member?.user.bot
    ) {
        return;
    }

    if (!oldState.channelId && newState.channelId) {

        voiceSessions.set(
            userId,
            Date.now()
        );

    } else if (
        oldState.channelId &&
        !newState.channelId
    ) {

        const joinTime =
            voiceSessions.get(userId);

        if (joinTime) {

            const minutesInVoice =
                Math.floor(
                    (Date.now() - joinTime) / 60000
                );

            if (!userStats.has(userId)) {
                userStats.set(
                    userId,
                    {
                        messages: 0,
                        voiceMinutes: 0
                    }
                );
            }

            userStats.get(userId).voiceMinutes +=
                minutesInVoice;

            voiceSessions.delete(userId);
        }
    }
});

// =====================
// ARRIVÉE / DÉPART
// =====================

client.on('inviteCreate', async invite => {
    cacheGuildInvites(invite.guild);
});

client.on('guildMemberAdd', async member => {

    // SUIVI DE L'INVITATION
    try {

        const usedInvite =
            await detectUsedInvite(member.guild);

        if (usedInvite?.inviter?.id) {

            registerInviteJoin(
                member.guild,
                usedInvite.inviter.id,
                member.id,
                usedInvite.code
            );

            console.log(
                `📨 ${member.user.tag} a été invité par ${usedInvite.inviter.tag}`
            );
        }

    } catch (err) {
        console.error(
            "❌ Erreur suivi invitation :",
            err
        );
    }

    try {

        const unverifiedRole =
            member.guild.roles.cache.find(
                r =>
                    r.name.toLowerCase() === 'non vérifié' ||
                    r.name.toLowerCase() === 'non verifie'
            );

        if (unverifiedRole) {

            await member.roles
                .add(unverifiedRole)
                .catch(err =>
                    console.error(
                        "❌ Erreur ajout rôle Non vérifié :",
                        err
                    )
                );
        }

    } catch (err) {

        console.error(
            "❌ Erreur attribution rôle non vérifié :",
            err
        );
    }

    const welcomeChannel =
        member.guild.channels.cache.find(c => {

            if (!c.isTextBased() || !c.name) {
                return false;
            }

            const name =
                c.name.toLowerCase();

            return (
                name.includes('bienvenue') ||
                name.includes('welcome')
            );
        });

    if (welcomeChannel) {

        try {

            const welcomeEmbed =
                new EmbedBuilder()
                    .setDescription(
                        `🎉 **Bienvenue sur le serveur, ${member} !** 🎉\n\nN'oublie pas de te vérifier dans le salon dédié pour accéder au serveur ! 🛡️`
                    )
                    .setImage(IMAGE_URL)
                    .setColor('#57F287');

            await welcomeChannel.send({
                embeds: [welcomeEmbed]
            });

        } catch (err) {

            console.error(
                '❌ Erreur envoi bienvenue :',
                err
            );
        }
    }
});

client.on('guildMemberRemove', async member => {

    const leaveChannel =
        member.guild.channels.cache.find(c => {

            if (!c.isTextBased() || !c.name) {
                return false;
            }

            const name =
                c.name.toLowerCase();

            return (
                name.includes('départ') ||
                name.includes('depart') ||
                name.includes('au-revoir') ||
                name.includes('leave')
            );
        });

    if (!leaveChannel) {
        return;
    }

    try {

        const leaveEmbed =
            new EmbedBuilder()
                .setDescription(
                    `😢 **${member.user.tag} a quitté le serveur.**\n\nAu revoir et à bientôt ! 👋`
                )
                .setImage(IMAGE_URL)
                .setColor('#ED4245');

        await leaveChannel.send({
            embeds: [leaveEmbed]
        });

    } catch (err) {

        console.error(
            '❌ Erreur envoi départ :',
            err
        );
    }
});

// =====================
// INTERACTIONS
// =====================

client.on('interactionCreate', async interaction => {

    const {
        member,
        guild,
        channel
    } = interaction;

    // =====================
    // MENU TICKET
    // =====================

    if (
        interaction.isStringSelectMenu() &&
        interaction.customId === 'select_ticket_type'
    ) {

        const choice =
            interaction.values[0];

        const ticketType =
            choice === 'ticket_abus'
                ? 'abus'
                : 'staff';

        const result =
            await createTicket(
                guild,
                member,
                ticketType
            );

        if (result.error) {

            return interaction.reply({
                content: result.error,
                ephemeral: true
            });
        }

        return interaction.update({
            content:
                `✅ Ton ticket a bien été ouvert : ${result.ticket}`,
            components:
                interaction.message.components
        });
    }

    // =====================
    // BOUTONS
    // =====================

    if (interaction.isButton()) {

        if (interaction.customId === 'verify_user') {

            const unverifiedRole =
                guild.roles.cache.find(
                    r =>
                        r.name.toLowerCase() === 'non vérifié' ||
                        r.name.toLowerCase() === 'non verifie'
                );

            if (
                unverifiedRole &&
                member.roles.cache.has(
                    unverifiedRole.id
                )
            ) {

                await member.roles
                    .remove(unverifiedRole)
                    .catch(() => {});
            }

            await interaction.reply({
                content:
                    '✅ Vérification réussie ! Tu as désormais accès au serveur.',
                ephemeral: true
            });

            const rolesChannel =
                guild.channels.cache.find(c => {

                    if (
                        !c.isTextBased() ||
                        !c.name
                    ) {
                        return false;
                    }

                    const name =
                        c.name.toLowerCase();

                    return (
                        name.includes('rôle') ||
                        name.includes('role')
                    );
                });

            if (rolesChannel) {

                try {

                    const pingMsg =
                        await rolesChannel.send(
                            `${member}`
                        );

                    setTimeout(
                        () =>
                            pingMsg.delete().catch(() => {}),
                        1000
                    );

                } catch (err) {

                    console.error(
                        '❌ Erreur ping salon rôles :',
                        err
                    );
                }
            }

            const chatChannel =
                guild.channels.cache.find(c => {

                    if (
                        !c.isTextBased() ||
                        !c.name
                    ) {
                        return false;
                    }

                    const name =
                        c.name.toLowerCase();

                    return (
                        (
                            name.endsWith('chat') ||
                            name === 'chat'
                        ) &&
                        !name.includes('gestion') &&
                        !name.includes('ticket')
                    );
                });

            if (chatChannel) {

                try {

                    await chatChannel.send(
                        `Bienvenue à toi ${member} ! 🎉 J'espère que tu te plairas sur le serveur !`
                    );

                } catch (err) {

                    console.error(
                        '❌ Erreur envoi chat bienvenue :',
                        err
                    );
                }
            }

            return;
        }

        // =====================
        // GIVEAWAY PARTICIPATION
        // =====================

        if (interaction.customId === 'join_giveaway') {

            if (!client.giveawayParticipants) {
                client.giveawayParticipants =
                    new Map();
            }

            let participants =
                client.giveawayParticipants.get(
                    interaction.message.id
                );

            if (!participants) {

                participants =
                    new Set();

                client.giveawayParticipants.set(
                    interaction.message.id,
                    participants
                );
            }

            let joined;

            if (participants.has(member.id)) {

                participants.delete(member.id);
                joined = false;

            } else {

                participants.add(member.id);
                joined = true;
            }

            const count =
                participants.size;

            const oldEmbed =
                interaction.message.embeds[0];

            const updatedFields =
                (oldEmbed?.fields || []).map(
                    field => {

                        if (
                            field.name ===
                            '👥 Participants'
                        ) {

                            return {
                                name: '👥 Participants',
                                value: `**${count}**`,
                                inline: true
                            };
                        }

                        return {
                            name: field.name,
                            value: field.value,
                            inline: field.inline
                        };
                    }
                );

            const updatedEmbed =
                EmbedBuilder
                    .from(oldEmbed)
                    .setFields(updatedFields);

            const updatedRow =
                new ActionRowBuilder()
                    .addComponents(
                        new ButtonBuilder()
                            .setCustomId(
                                'join_giveaway'
                            )
                            .setLabel(
                                `🎉 Participer (${count})`
                            )
                            .setStyle(
                                ButtonStyle.Success
                            )
                    );

            try {

                await interaction.message.edit({
                    embeds: [updatedEmbed],
                    components: [updatedRow]
                });

            } catch (err) {

                console.error(
                    '❌ Impossible de mettre à jour le giveaway :',
                    err
                );
            }

            return interaction.reply({
                content: joined
                    ? `🎉 Tu participes au giveaway ! 👥 ${count} participant(s)`
                    : `❌ Tu t'es retiré du giveaway. 👥 ${count} participant(s)`,
                ephemeral: true
            });
        }

        // =====================
        // RÔLES
        // =====================

        if (
            channel.name &&
            (
                channel.name
                    .toLowerCase()
                    .includes('rôle') ||
                channel.name
                    .toLowerCase()
                    .includes('role')
            )
        ) {

            const roleMap = {
                role_homme: '👔・Homme',
                role_femme: '👗・Femme',
                role_celibataire: '💔・Célibataire',
                role_couple: '💗・Couple',
                role_majeur: '🚬・Majeur',
                role_mineur: '🍭・Mineur'
            };

            const opposites = {
                '👔・Homme': ['👗・Femme'],
                '👗・Femme': ['👔・Homme'],
                '💔・Célibataire': ['💗・Couple'],
                '💗・Couple': ['💔・Célibataire'],
                '🚬・Majeur': ['🍭・Mineur'],
                '🍭・Mineur': ['🚬・Majeur']
            };

            const roleName =
                roleMap[interaction.customId];

            if (!roleName) {
                return;
            }

            const role =
                guild.roles.cache.find(
                    r => r.name === roleName
                );

            if (!role) {

                return interaction.reply({
                    content:
                        `Rôle ${roleName} introuvable !`,
                    ephemeral: true
                });
            }

            if (opposites[roleName]) {

                for (
                    const opp of opposites[roleName]
                ) {

                    const oppRole =
                        guild.roles.cache.find(
                            r => r.name === opp
                        );

                    if (oppRole) {
                        await member.roles
                            .remove(oppRole)
                            .catch(() => {});
                    }
                }
            }

            await member.roles.add(role);

            return interaction.reply({
                content:
                    `✅ Tu as maintenant le rôle **${roleName}**`,
                ephemeral: true
            });
        }

        return;
    }

    if (!interaction.isCommand()) {
        return;
    }

    const {
        commandName,
        options
    } = interaction;

    // =====================
    // COMMANDES ADMIN
    // =====================

    const adminCommands = [
        'ban',
        'unban',
        'kick',
        'giveaway',
        'actu',
        'renew'
    ];

    if (
        adminCommands.includes(commandName) &&
        !member.permissions.has(
            PermissionsBitField.Flags.Administrator
        )
    ) {

        return interaction.reply({
            content:
                '❌ Seuls les administrateurs peuvent utiliser cette commande.',
            ephemeral: true
        });
    }

    try {

        // =====================
        // /ACTU
        // =====================

        if (commandName === 'actu') {

            const totalMembers =
                guild.memberCount;

            const onlineMembers =
                guild.members.cache.filter(
                    m =>
                        m.presence &&
                        m.presence.status !== 'offline'
                ).size;

            let totalInVoice = 0;

            guild.channels.cache.forEach(c => {

                if (c.isVoiceBased()) {
                    totalInVoice += c.members.size;
                }
            });

            const actuEmbed =
                new EmbedBuilder()
                    .setTitle(
                        `📊 Actualités et Statistiques du Serveur`
                    )
                    .setDescription(
                        `Voici un aperçu en direct de **${guild.name}** :`
                    )
                    .addFields(
                        {
                            name: '👥 Membres totaux',
                            value: `**${totalMembers}**`,
                            inline: true
                        },
                        {
                            name: '🟢 En ligne',
                            value: `**${onlineMembers}**`,
                            inline: true
                        },
                        {
                            name: '🎙️ En vocal',
                            value: `**${totalInVoice}**`,
                            inline: true
                        }
                    )
                    .setImage(IMAGE_URL)
                    .setColor('#57F287');

            return interaction.reply({
                embeds: [actuEmbed]
            });
        }

        // =====================
        // /INVITE
        // =====================

        if (commandName === 'invite') {

            const targetUser =
                options.getUser('membre') ||
                interaction.user;

            const guildData =
                getGuildInviteData(guild.id);

            const inviterData =
                guildData[targetUser.id] || {
                    total: 0,
                    members: {}
                };

            const invitedMembers =
                Object.entries(
                    inviterData.members || {}
                );

            const totalInvites =
                inviterData.total ||
                invitedMembers.length;

            let memberList = [];

            for (
                const [memberId] of invitedMembers
            ) {

                const invitedMember =
                    guild.members.cache.get(
                        memberId
                    );

                memberList.push(
                    invitedMember
                        ? `🟢 <@${memberId}> — **Présent**`
                        : `🔴 <@${memberId}> — **Parti du serveur**`
                );
            }

            if (memberList.length === 0) {

                memberList.push(
                    'Aucune personne enregistrée pour le moment.'
                );
            }

            if (memberList.length > 20) {

                memberList =
                    memberList.slice(0, 20);

                memberList.push(
                    `... et **${invitedMembers.length - 20}** autre(s).`
                );
            }

            const inviteEmbed =
                new EmbedBuilder()
                    .setTitle(
                        `📨 Invitations de ${targetUser.username}`
                    )
                    .setDescription(
                        `👥 **Nombre de personnes invitées : ${totalInvites}**\n\n` +
                        `**Personnes ramenées sur le serveur :**\n\n` +
                        memberList.join('\n')
                    )
                    .setThumbnail(
                        targetUser.displayAvatarURL({
                            dynamic: true
                        })
                    )
                    .setColor('#57F287');

            return interaction.reply({
                embeds: [inviteEmbed]
            });
        }

        // =====================
        // /BAN
        // =====================

        if (commandName === 'ban') {

            await interaction.deferReply({
                ephemeral: false
            });

            const target =
                options.getUser('membre');

            const reason =
                options.getString('raison') ||
                'Aucune raison spécifiée';

            const memberTarget =
                await guild.members
                    .fetch(target.id)
                    .catch(() => null);

            if (!memberTarget) {
                return interaction.editReply({
                    content:
                        '❌ Membre introuvable.'
                });
            }

            if (!memberTarget.bannable) {
                return interaction.editReply({
                    content:
                        '❌ Je ne peux pas bannir ce membre (rôle trop élevé).'
                });
            }

            await guild.members.ban(
                target,
                { reason }
            );

            return interaction.editReply({
                content:
                    `🔨 **${target.tag}** a été banni avec succès par ${interaction.user}. (Raison : ${reason})`
            });
        }

        // =====================
        // /UNBAN
        // =====================

        if (commandName === 'unban') {

            await interaction.deferReply({
                ephemeral: false
            });

            const userId =
                options.getString('id');

            try {

                await guild.members.unban(
                    userId
                );

                return interaction.editReply({
                    content:
                        `✅ Le membre avec l'ID \`${userId}\` a été débanni avec succès par ${interaction.user}.`
                });

            } catch (err) {

                console.error(err);

                return interaction.editReply({
                    content:
                        '❌ Impossible de débannir cet utilisateur. Vérifie que l\'ID est correct et qu\'il est bien banni.'
                });
            }
        }

        // =====================
        // /KICK
        // =====================

        if (commandName === 'kick') {

            await interaction.deferReply({
                ephemeral: false
            });

            const target =
                options.getUser('membre');

            const reason =
                options.getString('raison') ||
                'Aucune raison spécifiée';

            const memberTarget =
                await guild.members
                    .fetch(target.id)
                    .catch(() => null);

            if (!memberTarget) {

                return interaction.editReply({
                    content:
                        '❌ Membre introuvable ou absent du serveur.'
                });
            }

            if (!memberTarget.kickable) {

                return interaction.editReply({
                    content:
                        '❌ Je ne peux pas exclure ce membre (son rôle est supérieur ou égal au mien).'
                });
            }

            await memberTarget.kick(reason);

            return interaction.editReply({
                content:
                    `👢 **${target.tag}** a été expulsé avec succès par ${interaction.user}. (Raison : ${reason})`
            });
        }

        // =====================
        // /MUTE
        // =====================

        if (commandName === 'mute') {

            await interaction.deferReply({
                ephemeral: false
            });

            const target =
                options.getUser('membre');

            const memberTarget =
                await guild.members
                    .fetch(target.id)
                    .catch(() => null);

            if (!memberTarget) {

                return interaction.editReply({
                    content:
                        '❌ Membre introuvable.'
                });
            }

            let mutedRole =
                guild.roles.cache.find(
                    r =>
                        r.name.toLowerCase() ===
                        'muted'
                );

            if (!mutedRole) {

                mutedRole =
                    await guild.roles.create({
                        name: 'Muted',
                        color: '#808080',
                        permissions: []
                    });
            }

            guild.channels.cache.forEach(
                async c => {

                    await c.permissionOverwrites
                        .edit(mutedRole, {
                            SendMessages: false,
                            SendMessagesInThreads: false,
                            AddReactions: false,
                            Speak: false
                        })
                        .catch(() => {});
                }
            );

            await memberTarget.roles.add(
                mutedRole
            );

            return interaction.editReply({
                content:
                    `🔇 **${target.tag}** a été muté avec succès par ${interaction.user}.`
            });
        }

        // =====================
        // /UNMUTE
        // =====================

        if (commandName === 'unmute') {

            await interaction.deferReply({
                ephemeral: false
            });

            const target =
                options.getUser('membre');

            const memberTarget =
                await guild.members
                    .fetch(target.id)
                    .catch(() => null);

            if (!memberTarget) {

                return interaction.editReply({
                    content:
                        '❌ Membre introuvable.'
                });
            }

            const mutedRole =
                guild.roles.cache.find(
                    r =>
                        r.name.toLowerCase() ===
                        'muted'
                );

            if (
                !mutedRole ||
                !memberTarget.roles.cache.has(
                    mutedRole.id
                )
            ) {

                return interaction.editReply({
                    content:
                        '❌ Ce membre n\'est pas muté.'
                });
            }

            await memberTarget.roles.remove(
                mutedRole
            );

            return interaction.editReply({
                content:
                    `🔊 **${target.tag}** a été unmuté avec succès par ${interaction.user}.`
            });
        }

        // =====================
        // /SAY
        // =====================

        if (commandName === 'say') {

            const messageText =
                options.getString('message');

            const attachment =
                options.getAttachment('image');

            const payload = {
                content: messageText
            };

            if (attachment) {
                payload.files = [
                    attachment.url
                ];
            }

            await channel.send(payload);

            return interaction.reply({
                content:
                    '✅ Message envoyé avec succès !',
                ephemeral: true
            });
        }

        // =====================
        // /GIVEAWAY
        // =====================

        if (commandName === 'giveaway') {

            const prize =
                options.getString('prix');

            const winnersCount =
                options.getInteger('gagnants');

            const durationMinutes =
                options.getInteger('duree');

            const durationMs =
                durationMinutes * 60 * 1000;

            const giveawayEmbed =
                new EmbedBuilder()
                    .setTitle('🎉 **GIVEAWAY** 🎉')
                    .setDescription(
                        'Clique sur le bouton ci-dessous pour participer ! 🍀'
                    )
                    .addFields(
                        {
                            name: '🎁 Prix',
                            value: `**${prize}**`,
                            inline: false
                        },
                        {
                            name: '👑 Gagnant(s)',
                            value: `**${winnersCount}**`,
                            inline: true
                        },
                        {
                            name: '⏳ Durée',
                            value: `**${durationMinutes} minute(s)**`,
                            inline: true
                        },
                        {
                            name: '👥 Participants',
                            value: '**0**',
                            inline: true
                        }
                    )
                    .setColor('#FF73FA');

            const row =
                new ActionRowBuilder()
                    .addComponents(
                        new ButtonBuilder()
                            .setCustomId(
                                'join_giveaway'
                            )
                            .setLabel(
                                '🎉 Participer (0)'
                            )
                            .setStyle(
                                ButtonStyle.Success
                            )
                    );

            const giveawayMessage =
                await interaction.reply({
                    embeds: [giveawayEmbed],
                    components: [row],
                    fetchReply: true
                });

            if (!client.giveawayParticipants) {
                client.giveawayParticipants =
                    new Map();
            }

            client.giveawayParticipants.set(
                giveawayMessage.id,
                new Set()
            );

            setTimeout(
                async () => {

                    const participants =
                        Array.from(
                            client
                                .giveawayParticipants
                                .get(
                                    giveawayMessage.id
                                ) || []
                        );

                    client.giveawayParticipants.delete(
                        giveawayMessage.id
                    );

                    let winnersText =
                        'Aucun participant... 😢';

                    if (
                        participants.length > 0
                    ) {

                        const shuffled =
                            [...participants].sort(
                                () =>
                                    Math.random() - 0.5
                            );

                        const selectedWinners =
                            shuffled.slice(
                                0,
                                winnersCount
                            );

                        winnersText =
                            selectedWinners
                                .map(
                                    id => `<@${id}>`
                                )
                                .join(', ');
                    }

                    // PAS D'IMAGE / GIF
                    const endedEmbed =
                        new EmbedBuilder()
                            .setTitle(
                                '🎉 **GIVEAWAY TERMINÉ** 🎉'
                            )
                            .addFields(
                                {
                                    name: '🎁 Prix',
                                    value: `**${prize}**`,
                                    inline: false
                                },
                                {
                                    name: '👥 Participants',
                                    value: `**${participants.length}**`,
                                    inline: true
                                },
                                {
                                    name: '👑 Gagnant(s)',
                                    value: winnersText,
                                    inline: false
                                }
                            )
                            .setColor('#5865F2');

                    try {

                        await giveawayMessage.edit({
                            embeds: [endedEmbed],
                            components: []
                        });

                        if (
                            participants.length > 0
                        ) {

                            await channel.send(
                                `🎊 Félicitations à ${winnersText} qui remporte(nt) **${prize}** !`
                            );

                        } else {

                            await channel.send(
                                `😢 Le giveaway **${prize}** est terminé, mais il n'y avait aucun participant.`
                            );
                        }

                    } catch (err) {

                        console.error(
                            'Erreur fin giveaway :',
                            err
                        );
                    }

                },
                durationMs
            );

            return;
        }

        // =====================
        // /CLOSE
        // =====================

        if (commandName === 'close') {

            if (
                !channel.name.includes(
                    'ticket-'
                )
            ) {

                return interaction.reply({
                    content:
                        '❌ Cette commande ne peut être utilisée que dans un salon de ticket.',
                    ephemeral: true
                });
            }

            await interaction.reply({
                content:
                    '🔒 Fermeture du ticket en cours...'
            });

            setTimeout(
                () =>
                    channel.delete().catch(
                        () => {}
                    ),
                3000
            );

            return;
        }

        // =====================
        // /RENEW
        // =====================

        if (commandName === 'renew') {

            const position =
                channel.position;

            const newChannel =
                await channel.clone({
                    position
                });

            await channel.delete();

            await newChannel.send(
                `✨ Salon réinitialisé par ${member}.`
            );

            return;
        }

        // =====================
        // /LOCK
        // =====================

        if (commandName === 'lock') {

            await channel.permissionOverwrites.edit(
                guild.roles.everyone,
                {
                    SendMessages: false
                }
            );

            return interaction.reply({
                content:
                    '🔒 Le salon a été verrouillé. Les membres ne peuvent plus y écrire.',
                ephemeral: true
            });
        }

        // =====================
        // /UNLOCK
        // =====================

        if (commandName === 'unlock') {

            await channel.permissionOverwrites.edit(
                guild.roles.everyone,
                {
                    SendMessages: null
                }
            );

            return interaction.reply({
                content:
                    '🔓 Le salon a été déverrouillé.',
                ephemeral: true
            });
        }

        // =====================
        // /CLEAR
        // =====================

        if (commandName === 'clear') {

            const count =
                options.getInteger('nombre');

            const fetched =
                await channel.messages.fetch({
                    limit: count
                });

            await channel.bulkDelete(
                fetched,
                true
            );

            return interaction.reply({
                content:
                    `🧹 ${count} messages supprimés.`,
                ephemeral: true
            });
        }

        // =====================
        // /STATS
        // =====================

        if (commandName === 'stats') {

            const targetUser =
                options.getUser('membre') ||
                member.user;

            const targetId =
                targetUser.id;

            const currentVoiceMinutes =
                voiceSessions.has(targetId)
                    ? Math.floor(
                        (
                            Date.now() -
                            voiceSessions.get(
                                targetId
                            )
                        ) / 60000
                    )
                    : 0;

            const stats =
                userStats.get(targetId) || {
                    messages: 0,
                    voiceMinutes: 0
                };

            const totalVoiceMinutes =
                stats.voiceMinutes +
                currentVoiceMinutes;

            const statsEmbed =
                new EmbedBuilder()
                    .setTitle(
                        `📊 Statistiques de ${targetUser.username}`
                    )
                    .addFields(
                        {
                            name: '💬 Messages envoyés',
                            value: `**${stats.messages}**`,
                            inline: false
                        },
                        {
                            name: '🎙️ Temps en vocal',
                            value:
                                `**${Math.floor(totalVoiceMinutes / 60)}h ${totalVoiceMinutes % 60}m**`,
                            inline: false
                        }
                    )
                    .setImage(IMAGE_URL)
                    .setColor('#5865F2');

            return interaction.reply({
                embeds: [statsEmbed]
            });
        }

        // =====================
        // /RANK
        // =====================

        if (commandName === 'rank') {

            const targetUser =
                options.getUser('membre') ||
                member.user;

            const targetId =
                targetUser.id;

            const currentVoiceMinutes =
                voiceSessions.has(targetId)
                    ? Math.floor(
                        (
                            Date.now() -
                            voiceSessions.get(
                                targetId
                            )
                        ) / 60000
                    )
                    : 0;

            const stats =
                userStats.get(targetId) || {
                    messages: 0,
                    voiceMinutes: 0
                };

            const totalVoiceMinutes =
                stats.voiceMinutes +
                currentVoiceMinutes;

            const messagesCount =
                stats.messages;

            const hasCompleted =
                messagesCount >= 1000 ||
                totalVoiceMinutes >= 600;

            let description =
                `📈 **Progression de ${targetUser} pour le grade :**\n\n` +
                `💬 Messages : **${messagesCount} / 1000**\n` +
                `🎙️ Vocal : **${Math.floor(totalVoiceMinutes / 60)}h ${totalVoiceMinutes % 60}m / 10h**\n\n`;

            if (hasCompleted) {

                description +=
                    `🎉 **Objectif accompli !** La condition (1000 messages OU 10h de vocal) est remplie !\n` +
                    `🚨 **Veuillez appeler un modérateur pour obtenir votre grade !**`;

            } else {

                description +=
                    `⏳ Objectif non atteint. Continue d'être actif pour débloquer ton grade !`;
            }

            const rankEmbed =
                new EmbedBuilder()
                    .setTitle(
                        `🏆 Vérification du Grade`
                    )
                    .setDescription(description)
                    .setImage(IMAGE_URL)
                    .setColor(
                        hasCompleted
                            ? '#57F287'
                            : '#ED4245'
                    );

            return interaction.reply({
                embeds: [rankEmbed]
            });
        }

        // =====================
        // /DOX
        // =====================

        if (commandName === 'dox') {

            await interaction.deferReply({
                ephemeral: false
            });

            const targetUser =
                options.getUser('membre') ||
                member.user;

            await interaction.editReply({
                content:
                    `📁 Téléchargement des données de ${targetUser} en cours... (Demandé par ${interaction.user})`
            });

            setTimeout(
                async () => {

                    try {

                        await interaction.editReply({
                            content:
                                `✅ Téléchargement des données de ${targetUser} terminé avec succès !`
                        });

                    } catch (err) {

                        console.error(
                            'Erreur fin de commande dox :',
                            err
                        );
                    }

                },
                10 * 60 * 1000
            );

            return;
        }

    } catch (err) {

        console.error(err);

        if (
            interaction.deferred ||
            interaction.replied
        ) {

            return interaction
                .editReply({
                    content:
                        '❌ Une erreur est survenue lors de l\'exécution de cette commande.'
                })
                .catch(() => {});

        } else {

            return interaction
                .reply({
                    content:
                        '❌ Une erreur est survenue lors de l\'exécution de cette commande.',
                    ephemeral: true
                })
                .catch(() => {});
        }
    }
});

// =====================
// KEEP-ALIVE & LOGIN
// =====================

const express = require('express');

const app = express();

app.get('/', (req, res) =>
    res.send('Bot en ligne !')
);

app.listen(
    3000,
    () =>
        console.log(
            '🌐 Serveur HTTP actif sur port 3000'
        )
);

client.login(process.env.TOKEN);
