const { EmbedBuilder } = require("discord.js");
const delay = require("./utils/delay");

module.exports = function craftCard({ ssc, sendEmbed }) {
    return async function craftCards(to, properties, transaction_id) {
        try {
            await delay(9000);

            const tryGetTx = id =>
                new Promise(resolve => {
                    ssc.getTransactionInfo(id, (err, result) => {
                        resolve(err || !result ? null : result);
                    });
                });

            const txInfo =
                (await tryGetTx(`${transaction_id}-0`)) ||
                (await tryGetTx(transaction_id));

            if (!txInfo || !txInfo.logs) return;

            let transaction;
            try {
                transaction = JSON.parse(txInfo.logs);
            } catch {
                return;
            }

            if (transaction.errors || !transaction.events) return;

            const rarityPriority = {
                L: 5,
                E: 4,
                S: 3,
                R: 2,
                C: 1
            };

            const rarityColors = {
                L: "#f39c12",
                E: "#9b59b6",
                S: "#2ecc71",
                R: "#7ed6df",
                C: "#95a5a6"
            };

            const craftedColor = "#e84393";

            const rarityNames = {
                L: "Legendary",
                E: "Epic",
                S: "Seasonal",
                R: "Rare",
                C: "Common",
                X: "Crafted"
            };

            const getRarityCode = type => {
                const first = type.charAt(0).toUpperCase();
                if (first === "L" || first === "E" || first === "S" || first === "R") {
                    return first;
                }
                return "C";
            };

            const isSingle = properties.length === 1;
            const isCrafted =
                properties.some(p => p.class?.toLowerCase() === "crafted");

            const isCraftedSingle = isSingle && isCrafted;

            let highestRarity = "R";

            if (isCraftedSingle) {
                highestRarity = "X";
            } else {
                for (const card of properties) {
                    const rarity = getRarityCode(card.type);
                    if (rarityPriority[rarity] > rarityPriority[highestRarity]) {
                        highestRarity = rarity;
                    }
                }
            }

            const embed = new EmbedBuilder()
                .setTitle(
                    isSingle || isCrafted
                        ? `${to} — Issued`
                        : `${to} — ${rarityNames[highestRarity]} pack`
                )
                .setColor(
                    isSingle || isCrafted
                        ? craftedColor
                        : rarityColors[highestRarity]
                );

            if (isSingle) {
                const card = properties[0];
                const [fans, luck, skill, im] = card.stats
                    .split(",")
                    .map(Number);

                embed.addFields({
                    name: card.type,
                    value:
                        `${isCrafted ? "Rarity: **Crafted**" : `Rarity: **${rarityNames[getRarityCode(card.type)]}**`}` +
                        ` | Class: **${card.class}**\n` +
                        `Fans: **${fans}** | Luck: **${luck}** | Skill: **${skill}** | IM: **${im}**`,
                    inline: false
                });
            } else {
                embed.addFields(
                    properties.slice(0, 3).map(card => {
                        const [fans, luck, skill, im] = card.stats
                            .split(",")
                            .map(Number);

                        const rarityCode = getRarityCode(card.type);

                        return {
                            name: card.type,
                            value:
                                `Rarity: **${rarityNames[rarityCode]}**\n` +
                                `Fans: **${fans}** | Luck: **${luck}**\n` +
                                `Skill: **${skill}** | IM: **${im}**`,
                            inline: true
                        };
                    })
                );
            }

            embed.setTimestamp(new Date());

            const targetChannel =
                isSingle || isCrafted
                    ? process.env.CHANNEL_ID_CRAFT_STREAM
                    : process.env.CHANNEL_ID_PACK_STREAM;

            await sendEmbed(embed, targetChannel);
        } catch (e) {
            console.error("Failed to craft card", e);
        }
    };
};
