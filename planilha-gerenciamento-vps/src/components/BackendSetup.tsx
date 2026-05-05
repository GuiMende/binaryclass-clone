import React from 'react';
import { FileCode, Database, Server, CheckCircle2 } from 'lucide-react';

const BackendSetup = () => {
  return (
    <div className="max-w-3xl mx-auto bg-dark-400 rounded-lg shadow-lg border border-dark-200 p-6">
      <h2 className="text-xl font-bold text-white mb-6 flex items-center">
        <Server size={24} className="text-gold-400 mr-2" />
        Instruções para Configuração do Backend
      </h2>

      <div className="space-y-6">
        <div className="bg-dark-200 rounded-lg p-4">
          <h3 className="text-lg font-medium text-white mb-2 flex items-center">
            <FileCode size={20} className="text-blue-400 mr-2" />
            Configuração do Express
          </h3>
          <p className="text-gray-300 mb-4 text-sm">
            Crie um arquivo <code className="bg-dark-400 px-1 py-0.5 rounded">server.js</code> na raiz do projeto com o seguinte conteúdo:
          </p>
          <div className="bg-dark-700 rounded-md p-4 overflow-x-auto text-sm">
            <pre className="text-gray-300">
              <code>{`const express = require('express');
const session = require('express-session');
const cors = require('cors');
const mysql = require('mysql2/promise');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors({
  origin: process.env.NODE_ENV === 'production' ? 'https://seu-dominio.com' : 'http://localhost:3000',
  credentials: true
}));

app.use(express.json());
app.use(session({
  secret: 'orion-trader-secret-key',
  resave: false,
  saveUninitialized: true,
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    maxAge: 24 * 60 * 60 * 1000 // 24 horas
  }
}));

// Conexão com o banco de dados
const pool = mysql.createPool({
  host: '193.203.175.173',
  user: 'u806099760_orion',
  password: process.env.DB_PASSWORD,
  database: 'u806099760_orion',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// Middleware de autenticação
const authMiddleware = async (req, res, next) => {
  // Verifica se o usuário tem um documento na sessão
  const userDocument = req.session.document;
  
  if (!userDocument) {
    return res.status(401).json({ error: 'Não autenticado' });
  }

  try {
    // Verifica se o documento existe na tabela vendas e tem status APPROVED
    const [rows] = await pool.execute(
      'SELECT * FROM vendas WHERE document = ? AND status = ?',
      [userDocument, 'APPROVED']
    );

    if (rows.length === 0) {
      return res.status(403).json({ error: 'Acesso negado' });
    }

    // Adiciona os dados do usuário ao objeto de requisição
    req.user = {
      document: rows[0].document,
      name: rows[0].nome,
      email: rows[0].email
    };

    next();
  } catch (error) {
    console.error('Erro ao verificar autenticação:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
};

// Rota para validar a sessão do usuário
app.get('/api/auth/validate', authMiddleware, (req, res) => {
  res.json({ 
    user: req.user,
    authenticated: true 
  });
});

// Rotas para operações (protegidas pelo middleware de autenticação)
app.get('/api/operations', authMiddleware, async (req, res) => {
  const userDocument = req.user.document;
  
  try {
    const [rows] = await pool.execute(
      'SELECT * FROM operations WHERE user_document = ? ORDER BY created_at DESC',
      [userDocument]
    );
    
    res.json(rows);
  } catch (error) {
    console.error('Erro ao buscar operações:', error);
    res.status(500).json({ error: 'Erro ao buscar operações' });
  }
});

app.post('/api/operations', authMiddleware, async (req, res) => {
  const { type, amount, result } = req.body;
  const userDocument = req.user.document;
  
  try {
    await pool.execute(
      'INSERT INTO operations (user_document, type, amount, result) VALUES (?, ?, ?, ?)',
      [userDocument, type, amount, result]
    );
    
    res.status(201).json({ message: 'Operação registrada com sucesso' });
  } catch (error) {
    console.error('Erro ao registrar operação:', error);
    res.status(500).json({ error: 'Erro ao registrar operação' });
  }
});

// Rotas para metas e configurações
app.get('/api/goals/daily', authMiddleware, async (req, res) => {
  const userDocument = req.user.document;
  
  try {
    // Busca as configurações do usuário
    const [settings] = await pool.execute(
      'SELECT * FROM user_settings WHERE user_document = ?',
      [userDocument]
    );
    
    // Se não existirem configurações, retorna valores padrão
    if (settings.length === 0) {
      return res.json({
        targetProfit: 100,
        maxLoss: 50,
        maxOperations: 15,
        currentProfit: 0,
        currentLoss: 0,
        operationsCount: 0
      });
    }
    
    // Busca as operações do dia
    const today = new Date().toISOString().split('T')[0];
    const [operations] = await pool.execute(
      'SELECT * FROM operations WHERE user_document = ? AND DATE(created_at) = ?',
      [userDocument, today]
    );
    
    // Calcula os valores atuais
    const currentProfit = operations
      .filter(op => op.result > 0)
      .reduce((sum, op) => sum + op.result, 0);
      
    const currentLoss = Math.abs(
      operations
        .filter(op => op.result < 0)
        .reduce((sum, op) => sum + op.result, 0)
    );
    
    res.json({
      targetProfit: settings[0].daily_target_profit,
      maxLoss: settings[0].daily_max_loss,
      maxOperations: settings[0].daily_max_operations,
      currentProfit,
      currentLoss,
      operationsCount: operations.length
    });
  } catch (error) {
    console.error('Erro ao buscar metas diárias:', error);
    res.status(500).json({ error: 'Erro ao buscar metas diárias' });
  }
});

app.get('/api/settings', authMiddleware, async (req, res) => {
  const userDocument = req.user.document;
  
  try {
    const [rows] = await pool.execute(
      'SELECT * FROM user_settings WHERE user_document = ?',
      [userDocument]
    );
    
    if (rows.length === 0) {
      // Retorna configurações padrão se não existirem
      return res.json({
        dailyTargetProfit: 100,
        dailyMaxLoss: 50,
        dailyMaxOperations: 15,
        weeklyTargetProfit: 500,
        weeklyMaxLoss: 250,
        weeklyMaxOperations: 75,
        monthlyTargetProfit: 2000,
        monthlyMaxLoss: 1000,
        monthlyMaxOperations: 300,
        defaultEntryAmount: 50,
        enableMartingale: false,
        martingaleMultiplier: 2,
        maxMartingaleLevel: 3
      });
    }
    
    // Retorna as configurações no formato esperado pelo frontend
    res.json({
      dailyTargetProfit: rows[0].daily_target_profit,
      dailyMaxLoss: rows[0].daily_max_loss,
      dailyMaxOperations: rows[0].daily_max_operations,
      weeklyTargetProfit: rows[0].weekly_target_profit,
      weeklyMaxLoss: rows[0].weekly_max_loss,
      weeklyMaxOperations: rows[0].weekly_max_operations,
      monthlyTargetProfit: rows[0].monthly_target_profit,
      monthlyMaxLoss: rows[0].monthly_max_loss,
      monthlyMaxOperations: rows[0].monthly_max_operations,
      defaultEntryAmount: rows[0].default_entry_amount,
      enableMartingale: rows[0].enable_martingale === 1,
      martingaleMultiplier: rows[0].martingale_multiplier,
      maxMartingaleLevel: rows[0].max_martingale_level
    });
  } catch (error) {
    console.error('Erro ao buscar configurações:', error);
    res.status(500).json({ error: 'Erro ao buscar configurações' });
  }
});

app.post('/api/settings', authMiddleware, async (req, res) => {
  const userDocument = req.user.document;
  const settings = req.body;
  
  try {
    // Verifica se o usuário já tem configurações
    const [rows] = await pool.execute(
      'SELECT * FROM user_settings WHERE user_document = ?',
      [userDocument]
    );
    
    if (rows.length === 0) {
      // Insere novas configurações
      await pool.execute(
        \`INSERT INTO user_settings (
          user_document, 
          daily_target_profit, daily_max_loss, daily_max_operations,
          weekly_target_profit, weekly_max_loss, weekly_max_operations,
          monthly_target_profit, monthly_max_loss, monthly_max_operations,
          default_entry_amount, enable_martingale, martingale_multiplier, max_martingale_level
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)\`,
        [
          userDocument,
          settings.dailyTargetProfit, settings.dailyMaxLoss, settings.dailyMaxOperations,
          settings.weeklyTargetProfit, settings.weeklyMaxLoss, settings.weeklyMaxOperations,
          settings.monthlyTargetProfit, settings.monthlyMaxLoss, settings.monthlyMaxOperations,
          settings.defaultEntryAmount, settings.enableMartingale ? 1 : 0, 
          settings.martingaleMultiplier, settings.maxMartingaleLevel
        ]
      );
    } else {
      // Atualiza configurações existentes
      await pool.execute(
        \`UPDATE user_settings SET
          daily_target_profit = ?, daily_max_loss = ?, daily_max_operations = ?,
          weekly_target_profit = ?, weekly_max_loss = ?, weekly_max_operations = ?,
          monthly_target_profit = ?, monthly_max_loss = ?, monthly_max_operations = ?,
          default_entry_amount = ?, enable_martingale = ?, martingale_multiplier = ?, max_martingale_level = ?
          WHERE user_document = ?\`,
        [
          settings.dailyTargetProfit, settings.dailyMaxLoss, settings.dailyMaxOperations,
          settings.weeklyTargetProfit, settings.weeklyMaxLoss, settings.weeklyMaxOperations,
          settings.monthlyTargetProfit, settings.monthlyMaxLoss, settings.monthlyMaxOperations,
          settings.defaultEntryAmount, settings.enableMartingale ? 1 : 0, 
          settings.martingaleMultiplier, settings.maxMartingaleLevel,
          userDocument
        ]
      );
    }
    
    res.json({ message: 'Configurações salvas com sucesso' });
  } catch (error) {
    console.error('Erro ao salvar configurações:', error);
    res.status(500).json({ error: 'Erro ao salvar configurações' });
  }
});

// Em produção, serve os arquivos estáticos do frontend
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, 'build')));
  
  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'build', 'index.html'));
  });
}

// Inicia o servidor
app.listen(PORT, () => {
  console.log(\`Servidor rodando na porta \${PORT}\`);
});`}</code>
            </pre>
          </div>
        </div>

        <div className="bg-dark-200 rounded-lg p-4">
          <h3 className="text-lg font-medium text-white mb-2 flex items-center">
            <Database size={20} className="text-purple-400 mr-2" />
            Criação das Tabelas no Banco de Dados
          </h3>
          <p className="text-gray-300 mb-4 text-sm">
            Execute as seguintes queries SQL para criar as tabelas necessárias:
          </p>
          <div className="bg-dark-700 rounded-md p-4 overflow-x-auto text-sm">
            <pre className="text-gray-300">
              <code>{`-- Tabela para armazenar as operações dos usuários
CREATE TABLE IF NOT EXISTS operations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_document VARCHAR(20) NOT NULL,
  type ENUM('CALL', 'PUT') NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  result DECIMAL(10,2) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX user_document_idx (user_document),
  INDEX created_at_idx (created_at)
);

-- Tabela para configurações dos usuários
CREATE TABLE IF NOT EXISTS user_settings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_document VARCHAR(20) NOT NULL UNIQUE,
  daily_target_profit DECIMAL(10,2) DEFAULT 100.00,
  daily_max_loss DECIMAL(10,2) DEFAULT 50.00,
  daily_max_operations INT DEFAULT 15,
  weekly_target_profit DECIMAL(10,2) DEFAULT 500.00,
  weekly_max_loss DECIMAL(10,2) DEFAULT 250.00,
  weekly_max_operations INT DEFAULT 75,
  monthly_target_profit DECIMAL(10,2) DEFAULT 2000.00,
  monthly_max_loss DECIMAL(10,2) DEFAULT 1000.00,
  monthly_max_operations INT DEFAULT 300,
  default_entry_amount DECIMAL(10,2) DEFAULT 50.00,
  enable_martingale TINYINT(1) DEFAULT 0,
  martingale_multiplier DECIMAL(5,2) DEFAULT 2.00,
  max_martingale_level INT DEFAULT 3,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX user_document_idx (user_document)
);`}</code>
            </pre>
          </div>
        </div>

        <div className="bg-dark-200 rounded-lg p-4">
          <h3 className="text-lg font-medium text-white mb-2 flex items-center">
            <CheckCircle2 size={20} className="text-gold-400 mr-2" />
            Arquivo de Ambiente (.env)
          </h3>
          <p className="text-gray-300 mb-4 text-sm">
            Crie um arquivo <code className="bg-dark-400 px-1 py-0.5 rounded">.env</code> na raiz do projeto com as seguintes variáveis:
          </p>
          <div className="bg-dark-700 rounded-md p-4 overflow-x-auto text-sm">
            <pre className="text-gray-300">
              <code>{`# Configurações do banco de dados
DB_PASSWORD=sua_senha_aqui

# Configuração do servidor
PORT=5000
NODE_ENV=development  # Altere para 'production' em ambiente de produção`}</code>
            </pre>
          </div>
        </div>

        <div className="bg-blue-900/30 rounded-lg p-4 border border-blue-800">
          <h3 className="text-lg font-medium text-white mb-2 flex items-center">
            <Server size={20} className="text-blue-400 mr-2" />
            Instalação de Dependências
          </h3>
          <p className="text-gray-300 mb-4 text-sm">
            Execute o seguinte comando para instalar as dependências do backend:
          </p>
          <div className="bg-dark-700 rounded-md p-4 overflow-x-auto text-sm">
            <pre className="text-gray-300">
              <code>npm install express express-session mysql2 cors dotenv</code>
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BackendSetup;