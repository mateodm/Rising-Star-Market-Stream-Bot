const { Client, GatewayIntentBits } = require("discord.js");
const dhive = require("@hiveio/dhive");
require("dotenv").config();
const SSC = require("sscjs");

const marketCards = require("./functions/market-cards");
const craftCard = require("./functions/issued-cards");
const sendEmbedFactory = require("./functions/messages/sendEmbed");

const ssc = new SSC("https://herpc.dtools.dev/");

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent
    ]
});

const sendEmbed = sendEmbedFactory({ client });

const checkCard = marketCards({
    ssc,
    sendEmbed
});

const craftCards = craftCard({
    ssc,
    sendEmbed
});

const CLIENT_TOKEN = process.env.CLIENT_TOKEN;

const NODES = [
    process.env.NODE_ONE,
    process.env.NODE_TWO,
    process.env.NODE_THREE,
    process.env.NODE_FOUR
];

client.login(CLIENT_TOKEN);

client.once("ready", () => {
    console.log("Bot conectado a Discord!");
    stream();
});

async function stream() {
    let currentNodeIndex = 0;

    async function connectToNode() {
        try {
            const dclient = new dhive.Client(NODES[currentNodeIndex]);
            const blockStream = dclient.blockchain.getBlockStream();

            console.log(`Conectado a Hive: ${NODES[currentNodeIndex]}`);

            blockStream.on("data", handleTransactions);
            blockStream.on("error", tryNextNode);
        } catch {
            tryNextNode();
        }
    }

    function tryNextNode() {
        currentNodeIndex++;
        if (currentNodeIndex >= NODES.length) {
            currentNodeIndex = 0;
            setTimeout(connectToNode, 20000);
        } else {
            setTimeout(connectToNode, 4000);
        }
    }

    connectToNode();
}

async function handleTransactions(block) {
    for (const transaction of block.transactions) {
        for (const operation of transaction.operations) {
            if (operation[1].id !== "ssc-mainnet-hive") continue;

            let parsed = JSON.parse(operation[1].json);
            if (!Array.isArray(parsed)) parsed = [parsed];

            for (const contract of parsed) {
                if (
                    contract.contractName === "nftmarket" &&
                    contract.contractAction === "buy" &&
                    contract.contractPayload.symbol === "STAR"
                ) {
                    await checkCard(
                        contract.contractPayload,
                        operation[1].required_auths[0],
                        transaction.transaction_id
                    );
                } else if (
                    contract.contractName === "nft" &&
                    contract.contractAction === "issueMultiple" &&
                    contract.contractPayload.instances[0].symbol === "STAR"
                ) {
                    const account = contract.contractPayload.instances[0].to;
                    const instances = contract.contractPayload.instances.map(
                        instance => instance.properties
                    );

                    await craftCards(
                        account,
                        instances,
                        transaction.transaction_id
                    );
                }
            }
        }
    }
}
