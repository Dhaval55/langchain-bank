require("dotenv").config();

const { ChatGoogleGenerativeAI } =
  require("@langchain/google-genai");

const { createAgent, context } = require("langchain");

const {
  getBalance,
  getTransactions,
  transferMoney
} = require("./tools");

const model = new ChatGoogleGenerativeAI({
    model: "gemini-3.1-flash-lite",
    temperature: 0
  });

const agent = createAgent({
  model,

  tools: [
    getBalance,
    getTransactions,
    transferMoney
  ],

  systemPrompt: `
    You are a banking assistant.

    Use tools to retrieve account information.

    Never guess balances or transactions.

  `
});

async function main() {
    try {
      console.log("1. Starting agent...");
  
      const response = await agent.invoke({
        messages: [
          {
            role: "user",
            // content: "Check account 1 balance"
            // content : "Transfer 5000 rupees from account 1 to account 2"
            content: "Transfer 5000 rupees from account 1 to account 2, then check my updated account 1 balance and show my last 5 transactions"
          }
        ]
      });
  
      console.log("2. Agent completed!");
  
      console.log(
        response.messages[
          response.messages.length - 1
        ].content
      );
  
    } catch (error) {
      console.error("ERROR:", error);
    }
  }


main().catch(console.error);