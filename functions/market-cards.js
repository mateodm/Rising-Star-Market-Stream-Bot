const { EmbedBuilder } = require("discord.js");
const delay = require("./utils/delay");
const requestWithRetry = require("./requestRetry");

module.exports = function marketCards({ ssc, sendEmbed }) {
  return async function checkCard(contract, buyer, transaction_id) {
    try {
      await delay(25000);
      const tryGetTx = (id) =>
        new Promise((resolve) => {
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

      const [_, cardTradeHistory] = await Promise.all([
        requestWithRetry({
          jsonrpc: "2.0",
          id: 13,
          method: "find",
          params: {
            contract: "nftmarket",
            table: "STARsellBook",
            query: { nftId: { $in: contract.nfts } },
            limit: 1000,
          },
        }),
        requestWithRetry({
          jsonrpc: "2.0",
          id: 15,
          method: "find",
          params: {
            contract: "nftmarket",
            table: "STARtradesHistory",
            query: { "counterparties.nftIds": { $in: contract.nfts } },
            limit: 1000,
          },
        }),
      ]);
      if (!cardTradeHistory?.result?.length) return;

      const counterparties = cardTradeHistory.result[0].counterparties;
      const nftIds = counterparties.flatMap((c) =>
        c.nftIds.map((id) => Number(id)),
      );

      const cardInInstances = await requestWithRetry({
        jsonrpc: "2.0",
        id: 16,
        method: "find",
        params: {
          contract: "nft",
          table: "STARinstances",
          query: { _id: { $in: nftIds } },
          limit: 1000,
        },
      });

      const groupedSales = {};

      for (const counterparty of counterparties) {
        const seller = counterparty.account;

        if (!groupedSales[seller]) {
          groupedSales[seller] = {
            nfts: [],
            totalPrice: 0,
            received: 0,
            nftTypes: {},
            stats: { fans: 0, luck: 0, skill: 0, im: 0 },
          };
        }

        for (const nft of cardInInstances.result) {
          if (counterparty.nftIds.includes(nft._id.toString())) {
            const stats = nft.properties.stats.split(",").map(Number);
            groupedSales[seller].stats.fans += stats[0];
            groupedSales[seller].stats.luck += stats[1];
            groupedSales[seller].stats.skill += stats[2];
            groupedSales[seller].stats.im += stats[3];

            const type = nft.properties.type;
            groupedSales[seller].nftTypes[type] =
              (groupedSales[seller].nftTypes[type] || 0) + 1;

            groupedSales[seller].nfts.push(nft._id);
          }
        }

        for (const nftSale of counterparty.nftSales) {
          groupedSales[seller].totalPrice += Number(nftSale.price);
        }

        groupedSales[seller].received += Number(counterparty.paymentTotal);
      }

      for (const [seller, data] of Object.entries(groupedSales)) {
        const symbol = contract.expPriceSymbol;

        const nftSummary =
          Object.entries(data.nftTypes)
            .map(([type, count]) => `**${count}** ${type}`)
            .join(", ") || "N/A";

        if (symbol) {
          const embed = new EmbedBuilder()
            .setTitle(
              "Market Stream Bot - We’d appreciate your support with a donation to keep this bot running.",
            )
            .setURL("https://hivenfts.com/rising-star/history/")
            .setDescription(
              `**${buyer}** bought **${data.nfts.length} NFTs** - ${nftSummary}`,
            )
            .setColor("#ff9ff0")
            .addFields(
              {
                name: "Stats",
                value: `Fans: **${data.stats.fans}**, Luck: **${data.stats.luck}**, Skill: **${data.stats.skill}**, IM: **${data.stats.im}**`,
              },
              {
                name: "Transaction",
                value: `\`${transaction_id}\` | IDs: ||${contract.nfts.join(", ")}||`,
              },
              { name: "Seller", value: seller, inline: true },
              {
                name: "Total Price",
                value: `${data.totalPrice.toLocaleString("en-GB")} ${symbol}`,
                inline: true,
              },
              {
                name: "Received by Seller",
                value: `${data.received.toLocaleString("en-GB")} ${symbol}`,
                inline: true,
              },
            )
            .setTimestamp(new Date());

          await sendEmbed(embed, process.env.CHANNEL_ID);
        }
      }
    } catch (e) {
      console.error(e);
    }
  };
};
