/**
 * Logger module for migration operations
 * 
 * Provides structured logging with different log levels and context support.
 */

import * as fs from 'fs';
import * as path from 'path';
import { MigrationConfig, MigrationLogEntry } from '../types';

/**
 * Logger for migration operations with file and console output
 */
export class Logger {
  private config: MigrationConfig;
  private logFilePath: string | null = null;
  private logEntries: MigrationLogEntry[] = [];

  constructor(config: MigrationConfig, logDir?: string) {
    this.config = config;

    // Set up log file if logDir is provided
    if (logDir) {
      const now = new Date();
      const year = now.getFullYear();
      const month = String(now.getMonth() + 1).padStart(2, '0');
      const day = String(now.getDate()).padStart(2, '0');
      const hours = String(now.getHours()).padStart(2, '0');
      const minutes = String(now.getMinutes()).padStart(2, '0');
      const seconds = String(now.getSeconds()).padStart(2, '0');
      const timestamp = `${year}${month}${day}_${hours}${minutes}${seconds}`;
      this.logFilePath = path.join(logDir, `migration_${timestamp}.log`);
      
      // Ensure log directory exists
      if (!fs.existsSync(logDir)) {
        fs.mkdirSync(logDir, { recursive: true });
      }
    }
  }

  /**
   * Log a debug message
   */
  debug(message: string, context?: Record<string, any>, source: string = 'Migration'): void {
    if (this.config.logLevel === 'debug') {
      this.log('debug', message, context, source);
    }
  }

  /**
   * Log an info message
   */
  info(message: string, context?: Record<string, any>, source: string = 'Migration'): void {
    if (['debug', 'info'].includes(this.config.logLevel)) {
      this.log('info', message, context, source);
    }
  }

  /**
   * Log a warning message
   */
  warn(message: string, context?: Record<string, any>, source: string = 'Migration'): void {
    if (['debug', 'info', 'warn'].includes(this.config.logLevel)) {
      this.log('warn', message, context, source);
    }
  }

  /**
   * Log an error message
   */
  error(message: string, context?: Record<string, any>, source: string = 'Migration'): void {
    this.log('error', message, context, source);
  }

  /**
   * Internal logging method
   */
  private log(
    level: 'debug' | 'info' | 'warn' | 'error',
    message: string,
    context?: Record<string, any>,
    source: string = 'Migration'
  ): void {
    const entry: MigrationLogEntry = {
      level,
      message,
      timestamp: new Date(),
      context,
      source
    };

    this.logEntries.push(entry);

    // Console output with color coding
    const colorCode = {
      debug: '\x1b[36m', // Cyan
      info: '\x1b[32m',  // Green
      warn: '\x1b[33m',  // Yellow
      error: '\x1b[31m'  // Red
    }[level];
    const resetCode = '\x1b[0m';

    const timestamp = entry.timestamp.toISOString();
    const contextStr = context ? ` ${JSON.stringify(context)}` : '';
    const consoleMessage = `${colorCode}[${timestamp}] [${level.toUpperCase()}] [${source}]${resetCode} ${message}${contextStr}`;
    
    console.log(consoleMessage);

    // File output
    if (this.logFilePath) {
      const fileMessage = `[${timestamp}] [${level.toUpperCase()}] [${source}] ${message}${contextStr}\n`;
      fs.appendFileSync(this.logFilePath, fileMessage, 'utf-8');
    }
  }

  /**
   * Get all log entries
   */
  getLogEntries(): MigrationLogEntry[] {
    return [...this.logEntries];
  }

  /**
   * Get log entries filtered by level
   */
  getLogEntriesByLevel(level: 'debug' | 'info' | 'warn' | 'error'): MigrationLogEntry[] {
    return this.logEntries.filter(entry => entry.level === level);
  }

  /**
   * Get error count
   */
  getErrorCount(): number {
    return this.logEntries.filter(entry => entry.level === 'error').length;
  }

  /**
   * Get warning count
   */
  getWarningCount(): number {
    return this.logEntries.filter(entry => entry.level === 'warn').length;
  }

  /**
   * Save all logs to a file
   */
  saveLogsToFile(filePath: string): void {
    const logsJson = JSON.stringify(this.logEntries, null, 2);
    fs.writeFileSync(filePath, logsJson, 'utf-8');
  }

  /**
   * Clear all log entries
   */
  clear(): void {
    this.logEntries = [];
  }

  /**
   * Get path to the current log file
   */
  getLogFilePath(): string | null {
    return this.logFilePath;
  }
}
