const axios = require("axios");

const ENGINE_NODES = [
    process.env.ENGINE_NODE_ONE,
    process.env.ENGINE_NODE_TWO,
    process.env.ENGINE_NODE_THREE
];

async function requestWithRetry(payload) {
    let index = 0;
    while (index < ENGINE_NODES.length) {
        try {
            let response = await axios.post(ENGINE_NODES[index], payload);
            return response.data;
        } catch (error) {
            console.log(`Error con el nodo ${ENGINE_NODES[index]}, probando siguiente...`);
            index++;
        }
    }
    throw new Error("No se pudo conectar a ningún nodo de Hive Engine.");
}

module.exports = requestWithRetry