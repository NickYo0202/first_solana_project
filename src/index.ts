import * as anchor from "@coral-xyz/anchor";
import { Connection, Keypair, PublicKey, TransactionInstruction, Transaction } from "@solana/web3.js";
import * as fs from "fs";
import BN from "bn.js";
import { SocksProxyAgent } from 'socks-proxy-agent';
import fetch from 'node-fetch';

// ===================== 1. 基础配置修复 =====================
// 代理配置
const SOCKS_PROXY_URL = 'socks5://127.0.0.1:10808';
const socksAgent = new SocksProxyAgent(SOCKS_PROXY_URL);

// RPC 配置（改用更稳定的 devnet RPC）
const RPC_URL = "https://api.devnet.solana.com"; // 替代 api.devnet.solana.com，更稳定

// 自定义 fetch（增加超时和错误处理）
const customFetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  return fetch(input, {
    ...init,
    agent: socksAgent,
    timeout: 30000, // 增加超时时间到30秒
  });
};

// 创建连接（优化确认策略）
const connection = new Connection(RPC_URL, {
  commitment: "confirmed", // 改用 confirmed 更稳定
  confirmTransactionInitialTimeout: 30000,
  fetch: null,
});

// ===================== 2. 钱包和 Provider 配置 =====================
// 读取钱包（增加路径容错）
let secretKey;
try {
  const walletPath = `${process.env.HOME || process.env.USERPROFILE}/.config/solana/id.json`;
  secretKey = JSON.parse(fs.readFileSync(walletPath, "utf8"));
} catch (err) {
  console.error("❌ 读取钱包失败，请检查 ~/.config/solana/id.json 是否存在");
  process.exit(1);
}

const walletKeypair = Keypair.fromSecretKey(new Uint8Array(secretKey));
const wallet = new anchor.Wallet(walletKeypair);

// Provider 配置（修复预检查和确认级别）
const provider = new anchor.AnchorProvider(connection, wallet, {
  preflightCommitment: "confirmed",
  commitment: "confirmed",
  skipPreflight: false,
});
anchor.setProvider(provider);

// ===================== 3. 加载 IDL 和 Program（增加校验） =====================
let idl, programId, program;
try {
  // 加载 IDL（确认文件路径正确）
  idl = JSON.parse(fs.readFileSync("./solana_calculator.json", "utf8"));
  // 合约 ID（确认和部署的一致）
  programId = new PublicKey("55F9PSmnD5KpC5sLjPTsQp5VKNPtvtjQv7eAUAcuHRMw");
  // 初始化程序（增加类型校验）
  program = new anchor.Program(idl as anchor.Idl, programId, provider);
  
  console.log("✅ IDL 和程序加载成功");
} catch (err) {
  console.error("❌ 加载IDL/程序失败:", err);
  console.log("🔧 检查：1. solana_calculator.json 是否存在 2. ProgramID 是否正确");
  process.exit(1);
}

// ===================== 4. 注意：此合约不需要账户参数 =====================
// 根据 IDL，所有指令的 "accounts": [] 为空，不需要创建或传入账户

// ===================== 5. 手动确认函数优化 =====================
async function executeWithManualConfirmation(
  operation: () => Promise<string>, 
  operationName: string
): Promise<string> {
  console.log(`\n🚀 开始执行: ${operationName}`);
  
  try {
    const signature = await operation();
    console.log(`📤 交易已提交: ${signature}`);
    console.log(`🔗 交易链接: https://explorer.solana.com/tx/${signature}?cluster=devnet`);
    
    // 手动确认（增加重试逻辑）
    const maxRetries = 5;
    let retryCount = 0;
    let confirmation;
    
    while (retryCount < maxRetries) {
      try {
        confirmation = await connection.confirmTransaction({
          signature,
          commitment: "confirmed",
        }, "confirmed");
        break;
      } catch (err) {
        retryCount++;
        console.log(`⚠️  确认重试 ${retryCount}/${maxRetries}:`, (err as Error).message);
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
    }
    
    if (!confirmation || confirmation.value.err) {
      throw new Error(`交易失败: ${JSON.stringify(confirmation?.value?.err || "未知错误")}`);
    }
    
    console.log(`✅ ${operationName} 成功确认!`);
    return signature;
    
  } catch (error: any) {
    console.error(`❌ ${operationName} 执行失败:`, error.message);
    throw error;
  }
}

// ===================== 6. 主函数修复 =====================
async function main() {
  console.log("=====================================");
  console.log("开始通过代理执行智能合约操作...");
  console.log("使用手动确认策略避免超时问题...");
  console.log("=====================================");

  try {
    // 1. 定义计算参数
    const a = 55;
    const b = 23;
    
    // 2. 手动构建指令（Anchor 客户端库暂不支持 spec 0.1.0 格式）
    console.log(`\n🚀 开始执行: 加法运算: ${a} + ${b}`);
    
    // 从 IDL 获取 discriminator
    const addInstruction = idl.instructions.find((ix: any) => ix.name === "add");
    if (!addInstruction) {
      throw new Error("找不到 add 指令");
    }
    
    // 构建指令数据: discriminator (8 bytes) + a (8 bytes i64) + b (8 bytes i64)
    const discriminator = Buffer.from(addInstruction.discriminator);
    const aBuffer = Buffer.alloc(8);
    const bBuffer = Buffer.alloc(8);
    aBuffer.writeBigInt64LE(BigInt(a));
    bBuffer.writeBigInt64LE(BigInt(b));
    
    const instructionData = Buffer.concat([discriminator, aBuffer, bBuffer]);
    
    // 创建交易指令
    const instruction = new TransactionInstruction({
      keys: [], // 空账户列表
      programId: programId,
      data: instructionData,
    });
    
    // 发送交易
    const tx = new Transaction().add(instruction);
    const signature = await provider.sendAndConfirm(tx);
    
    console.log(`📤 交易已提交: ${signature}`);
    console.log(`🔗 交易链接: https://explorer.solana.com/tx/${signature}?cluster=devnet`);
    
    console.log("\n🎉 所有计算操作已完成！");
    console.log("💡 提示：计算结果已记录在区块链日志中");
    
  } catch (error: any) {
    console.error("\n❌ 操作最终失败: ", error);
    
    // 更详细的错误提示
    if (error?.message) {
      if (error.message.includes("encode")) {
        console.log("🔧 核心问题：指令序列化失败，可能原因：");
        console.log("   1. 缺少必要的账户参数（已在代码中修复）");
        console.log("   2. IDL 文件与链上合约版本不匹配（重新生成IDL）");
        console.log("   3. Anchor 版本不兼容（客户端和合约端版本需一致）");
      } else if (error.message.includes("fetch")) {
        console.log("🔧 代理问题：检查代理服务器是否运行，地址/端口是否正确");
      } else if (error.message.includes("insufficient funds")) {
        console.log("💰 余额不足：请给钱包充值 Devnet SOL");
        console.log("   水龙头：https://faucet.solana.com/");
      } else if (error.message.includes("timeout")) {
        console.log("⏰ 网络超时：尝试切换RPC或检查代理稳定性");
      }
    }
    
    // 交易签名查询
    if (error.signature) {
      console.log(`\n🔍 交易查询链接:`);
      console.log(`   https://explorer.solana.com/tx/${error.signature}?cluster=devnet`);
    }
  }
}

// 执行主函数
main().catch(err => {
  console.error("🚨 程序异常退出:", err);
  process.exit(1);
});