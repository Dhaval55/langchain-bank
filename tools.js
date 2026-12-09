const { tool } = require("@langchain/core/tools");
const { z } = require("zod");
const pool = require("./database");

const getBalance = tool(
  async ({ accountId }) => {
    console.log("getBalance called...");
    const result = await pool.query(
      `SELECT id, name, balance
       FROM accounts
       WHERE id = $1`,
      [accountId]
    );

    if (result.rows.length === 0) {
      return "Account not found";
    }

    const account = result.rows[0];

    return JSON.stringify({
      name: account.name,
      balance: account.balance
    });
  },
  {
    name: "get_balance",
    description: "Get bank account balance using account ID",
    schema: z.object({
      accountId: z.number()
    })
  }
);

const getTransactions = tool(
    async ({ accountId }) => {
        console.log("getTrsansactions called...");
      const result = await pool.query(
        `SELECT *
         FROM transactions
         WHERE from_account = $1
            OR to_account = $1
         ORDER BY created_at DESC
         LIMIT 5`,
        [accountId]
      );
  
      return JSON.stringify(result.rows);
    },
    {
      name: "get_transactions",
      description: "Get last 5 transactions for an account",
      schema: z.object({
        accountId: z.number()
      })
    }
  );


//   const prepareTransfer = tool(
//     async ({ fromAccount, toAccount, amount }) => {
//         console.log("preparedTransfer called...");
//       if (amount <= 0) {
//         return "Invalid transfer amount";
//       }
  
//       if (fromAccount === toAccount) {
//         return "Cannot transfer to same account";
//       }
  
//       const result = await pool.query(
//         `SELECT id, name, balance
//          FROM accounts
//          WHERE id = ANY($1::int[])`,
//         [[fromAccount, toAccount]]
//       );
  
//       if (result.rows.length !== 2) {
//         return "Invalid account details";
//       }
  
//       const sender = result.rows.find(
//         a => a.id === fromAccount
//       );
  
//       const receiver = result.rows.find(
//         a => a.id === toAccount
//       );
  
//       if (Number(sender.balance) < amount) {
//         return "Insufficient balance";
//       }
  
//       return JSON.stringify({
//         status: "PENDING_CONFIRMATION",
//         from: sender.name,
//         to: receiver.name,
//         amount,
//         message: "Please confirm this transfer before execution"
//       });
//     },
//     {
//       name: "prepare_transfer",
//       description: "Prepare a money transfer preview. Does not transfer money.",
//       schema: z.object({
//         fromAccount: z.number(),
//         toAccount: z.number(),
//         amount: z.number()
//       })
//     }
//   );
const transferMoney = tool(
    async ({ fromAccount, toAccount, amount }) => {
  
      console.log("transferMoney called...");
  
      const client = await pool.connect();
  
      try {
        await client.query("BEGIN");
  
        // Get both accounts
        const result = await client.query(
          `SELECT id, name, balance
           FROM accounts
           WHERE id = ANY($1::int[])
           ORDER BY id
           FOR UPDATE`,
          [[fromAccount, toAccount]]
        );
  
        if (result.rows.length !== 2) {
          throw new Error("Account not found");
        }
  
        const sender = result.rows.find(
          account => account.id === fromAccount
        );
  
        const receiver = result.rows.find(
          account => account.id === toAccount
        );
  
        if (amount <= 0) {
          throw new Error("Invalid amount");
        }
  
        if (fromAccount === toAccount) {
          throw new Error("Cannot transfer to same account");
        }
  
        if (Number(sender.balance) < amount) {
          throw new Error("Insufficient balance");
        }
  
        // Deduct sender balance
        await client.query(
          `UPDATE accounts
           SET balance = balance - $1
           WHERE id = $2`,
          [amount, fromAccount]
        );
  
        // Add receiver balance
        await client.query(
          `UPDATE accounts
           SET balance = balance + $1
           WHERE id = $2`,
          [amount, toAccount]
        );
  
        // Insert transaction history
        await client.query(
          `INSERT INTO transactions
           (from_account, to_account, amount, transaction_type)
           VALUES ($1, $2, $3, $4)`,
          [fromAccount, toAccount, amount, "TRANSFER"]
        );
  
        await client.query("COMMIT");
  
        return JSON.stringify({
          success: true,
          message: "Money transferred successfully",
          from: sender.name,
          to: receiver.name,
          amount: amount
        });
  
      } catch (error) {
  
        await client.query("ROLLBACK");
  
        return JSON.stringify({
          success: false,
          message: error.message
        });
  
      } finally {
        client.release();
      }
    },
    {
      name: "transfer_money",
      description: "Transfer money from one bank account to another. Executes the transfer immediately.",
      schema: z.object({
        fromAccount: z.number(),
        toAccount: z.number(),
        amount: z.number()
      })
    }
  );
  module.exports = {
    getBalance,
    getTransactions,
    transferMoney
  };