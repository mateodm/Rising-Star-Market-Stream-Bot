async function sendMessage(content, channelID) {
    try {
        const channel = await client.channels.fetch(channelID);
        if (!channel) return;
        await channel.send(content);
    } catch (error) {
        console.log("Error al enviar el mensaje:", error);
    }
}

module.exports = sendMessage