function sendEmbed({ client }) {
    return async function send(embed, channelId) {
        const channel = await client.channels.fetch(channelId);
        if (!channel) return;
        await channel.send({ embeds: [embed] });
    };
};

module.exports = sendEmbed 