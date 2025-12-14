// 导入 Anchor 框架的所有预定义类型和宏，包括 Context、msg! 等核心组件
use anchor_lang::prelude::*;

// 声明程序的唯一标识符（Program ID），这是程序在 Solana 区块链上的地址
// 每个程序都有一个唯一的 ID，用于标识和调用该程序
declare_id!("55F9PSmnD5KpC5sLjPTsQp5VKNPtvtjQv7eAUAcuHRMw");

// #[program] 宏标记这是一个 Anchor 程序模块
// 该宏会自动生成程序的入口点和指令处理逻辑
#[program]
pub mod solana_calculator {
    // 导入父模块的所有内容，包括上面导入的 anchor_lang 组件
    use super::*;

    // 加法函数：执行两个数的加法运算，不需要任何账户存储
    // ctx: 执行上下文，这里为空结构体，不需要任何账户
    // a, b: 两个 64 位有符号整数参数，用于加法运算
    // 返回 Result<()>：成功返回 Ok(())，失败返回错误
    pub fn add(ctx: Context<Calculate>, a: i64, b: i64) -> Result<()> {
        // 执行加法运算
        let result = a + b;
        // 将计算结果记录到程序日志中，客户端可以通过解析日志获取结果
        msg!("Addition: {} + {} = {}", a, b, result);
        // 返回成功结果
        Ok(())
    }

    // 减法函数：执行两个数的减法运算
    // ctx: 执行上下文，不需要任何账户
    // a, b: 两个 64 位有符号整数参数，用于减法运算
    pub fn subtract(ctx: Context<Calculate>, a: i64, b: i64) -> Result<()> {
        // 执行减法运算
        let result = a - b;
        // 将计算结果记录到程序日志中
        msg!("Subtraction: {} - {} = {}", a, b, result);
        // 返回成功结果
        Ok(())
    }

    // 乘法函数：执行两个数的乘法运算
    // ctx: 执行上下文，不需要任何账户
    // a, b: 两个 64 位有符号整数参数，用于乘法运算
    pub fn multiply(ctx: Context<Calculate>, a: i64, b: i64) -> Result<()> {
        // 执行乘法运算
        let result = a * b;
        // 将计算结果记录到程序日志中
        msg!("Multiplication: {} * {} = {}", a, b, result);
        // 返回成功结果
        Ok(())
    }

    // 除法函数：执行两个数的除法运算
    // ctx: 执行上下文，不需要任何账户
    // a, b: 两个 64 位有符号整数参数，用于除法运算
    // 包含除零检查以避免程序崩溃
    pub fn divide(ctx: Context<Calculate>, a: i64, b: i64) -> Result<()> {
        // 检查除数是否为零，避免除零错误
        if b == 0 {
            // 如果除数为零，记录错误信息并返回自定义错误
            msg!("Error: Division by zero is not allowed");
            return Err(CalculatorError::DivisionByZero.into());
        }
        
        // 执行除法运算
        let result = a / b;
        // 将计算结果记录到程序日志中
        msg!("Division: {} / {} = {}", a, b, result);
        // 返回成功结果
        Ok(())
    }

    // 求余函数：计算两个数相除的余数
    // ctx: 执行上下文，不需要任何账户
    // a, b: 两个 64 位有符号整数参数，用于求余运算
    pub fn modulo(ctx: Context<Calculate>, a: i64, b: i64) -> Result<()> {
        // 检查除数是否为零
        if b == 0 {
            msg!("Error: Modulo by zero is not allowed");
            return Err(CalculatorError::DivisionByZero.into());
        }
        
        // 执行求余运算
        let result = a % b;
        // 将计算结果记录到程序日志中
        msg!("Modulo: {} % {} = {}", a, b, result);
        // 返回成功结果
        Ok(())
    }

    // 幂运算函数：计算 a 的 b 次方
    // ctx: 执行上下文，不需要任何账户
    // base: 底数
    // exponent: 指数（必须为非负数）
    pub fn power(ctx: Context<Calculate>, base: i64, exponent: u32) -> Result<()> {
        // 使用 Rust 内置的 pow 方法计算幂运算
        // 注意：这里可能会发生溢出，在生产环境中应该添加溢出检查
        let result = base.pow(exponent);
        // 将计算结果记录到程序日志中
        msg!("Power: {} ^ {} = {}", base, exponent, result);
        // 返回成功结果
        Ok(())
    }
}

// 计算指令的账户验证结构体
// 由于不需要任何账户存储，这是一个空结构体
#[derive(Accounts)]
pub struct Calculate {}

// 自定义错误枚举，用于处理计算过程中的特定错误
#[error_code]
pub enum CalculatorError {
    // 除零错误：当除数或求余的除数为零时抛出
    #[msg("Division by zero is not allowed")]
    DivisionByZero,
}