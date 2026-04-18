CREATE DATABASE IF NOT EXISTS banking_db;
USE banking_db;

-- Users table
CREATE TABLE users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    phone VARCHAR(20),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Accounts table
CREATE TABLE accounts (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    account_number VARCHAR(20) UNIQUE NOT NULL,
    balance DECIMAL(15,2) DEFAULT 0.00,
    status ENUM('active', 'closed') DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    closed_at TIMESTAMP NULL,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Transactions table
CREATE TABLE transactions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    account_id INT NOT NULL,
    type ENUM('credit', 'debit', 'transfer_in', 'transfer_out') NOT NULL,
    amount DECIMAL(15,2) NOT NULL,
    balance_after DECIMAL(15,2) NOT NULL,
    description VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (account_id) REFERENCES accounts(id)
);

-- Stored Procedures

DELIMITER //

-- Create a new user
CREATE PROCEDURE sp_create_user(
    IN p_name VARCHAR(100),
    IN p_email VARCHAR(100),
    IN p_phone VARCHAR(20)
)
BEGIN
    INSERT INTO users (name, email, phone) VALUES (p_name, p_email, p_phone);
    SELECT LAST_INSERT_ID() AS id, p_name AS name, p_email AS email, p_phone AS phone;
END //

-- Get all users
CREATE PROCEDURE sp_get_users()
BEGIN
    SELECT * FROM users ORDER BY created_at DESC;
END //

-- Open a new account for a user
CREATE PROCEDURE sp_open_account(IN p_user_id INT)
BEGIN
    DECLARE v_acc_num VARCHAR(20);
    SET v_acc_num = CONCAT('ACC', LPAD(FLOOR(RAND() * 10000000), 7, '0'));

    -- Ensure uniqueness
    WHILE EXISTS (SELECT 1 FROM accounts WHERE account_number = v_acc_num) DO
        SET v_acc_num = CONCAT('ACC', LPAD(FLOOR(RAND() * 10000000), 7, '0'));
    END WHILE;

    INSERT INTO accounts (user_id, account_number) VALUES (p_user_id, v_acc_num);
    SELECT LAST_INSERT_ID() AS id, v_acc_num AS account_number, 0.00 AS balance, 'active' AS status;
END //

-- Close an account
CREATE PROCEDURE sp_close_account(IN p_account_id INT)
BEGIN
    DECLARE v_balance DECIMAL(15,2);
    DECLARE v_status VARCHAR(10);

    SELECT balance, status INTO v_balance, v_status FROM accounts WHERE id = p_account_id;

    IF v_status IS NULL THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Account not found';
    ELSEIF v_status = 'closed' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Account is already closed';
    ELSEIF v_balance != 0 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Account balance must be zero to close';
    ELSE
        UPDATE accounts SET status = 'closed', closed_at = NOW() WHERE id = p_account_id;
        SELECT p_account_id AS id, 'closed' AS status;
    END IF;
END //

-- Credit money to an account
CREATE PROCEDURE sp_credit(
    IN p_account_id INT,
    IN p_amount DECIMAL(15,2),
    IN p_description VARCHAR(255)
)
BEGIN
    DECLARE v_balance DECIMAL(15,2);
    DECLARE v_status VARCHAR(10);

    SELECT balance, status INTO v_balance, v_status FROM accounts WHERE id = p_account_id;

    IF v_status IS NULL THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Account not found';
    ELSEIF v_status = 'closed' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Cannot transact on a closed account';
    ELSE
        SET v_balance = v_balance + p_amount;
        UPDATE accounts SET balance = v_balance WHERE id = p_account_id;
        INSERT INTO transactions (account_id, type, amount, balance_after, description)
            VALUES (p_account_id, 'credit', p_amount, v_balance, p_description);
        SELECT LAST_INSERT_ID() AS transaction_id, v_balance AS balance;
    END IF;
END //

-- Debit money from an account
CREATE PROCEDURE sp_debit(
    IN p_account_id INT,
    IN p_amount DECIMAL(15,2),
    IN p_description VARCHAR(255)
)
BEGIN
    DECLARE v_balance DECIMAL(15,2);
    DECLARE v_status VARCHAR(10);

    SELECT balance, status INTO v_balance, v_status FROM accounts WHERE id = p_account_id;

    IF v_status IS NULL THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Account not found';
    ELSEIF v_status = 'closed' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Cannot transact on a closed account';
    ELSEIF v_balance < p_amount THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Insufficient balance';
    ELSE
        SET v_balance = v_balance - p_amount;
        UPDATE accounts SET balance = v_balance WHERE id = p_account_id;
        INSERT INTO transactions (account_id, type, amount, balance_after, description)
            VALUES (p_account_id, 'debit', p_amount, v_balance, p_description);
        SELECT LAST_INSERT_ID() AS transaction_id, v_balance AS balance;
    END IF;
END //

-- Transfer between accounts
CREATE PROCEDURE sp_transfer(
    IN p_from_account INT,
    IN p_to_account INT,
    IN p_amount DECIMAL(15,2),
    IN p_description VARCHAR(255)
)
BEGIN
    DECLARE v_from_balance DECIMAL(15,2);
    DECLARE v_to_balance DECIMAL(15,2);
    DECLARE v_from_status VARCHAR(10);
    DECLARE v_to_status VARCHAR(10);
    DECLARE v_from_acc VARCHAR(20);
    DECLARE v_to_acc VARCHAR(20);

    IF p_from_account = p_to_account THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Cannot transfer to the same account';
    END IF;

    SELECT balance, status, account_number INTO v_from_balance, v_from_status, v_from_acc
        FROM accounts WHERE id = p_from_account;
    SELECT balance, status, account_number INTO v_to_balance, v_to_status, v_to_acc
        FROM accounts WHERE id = p_to_account;

    IF v_from_status IS NULL THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Source account not found';
    ELSEIF v_to_status IS NULL THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Destination account not found';
    ELSEIF v_from_status = 'closed' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Source account is closed';
    ELSEIF v_to_status = 'closed' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Destination account is closed';
    ELSEIF v_from_balance < p_amount THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Insufficient balance';
    ELSE
        SET v_from_balance = v_from_balance - p_amount;
        SET v_to_balance = v_to_balance + p_amount;

        UPDATE accounts SET balance = v_from_balance WHERE id = p_from_account;
        UPDATE accounts SET balance = v_to_balance WHERE id = p_to_account;

        INSERT INTO transactions (account_id, type, amount, balance_after, description)
            VALUES (p_from_account, 'transfer_out', p_amount, v_from_balance,
                    CONCAT('Transfer to ', v_to_acc, ': ', IFNULL(p_description, '')));
        INSERT INTO transactions (account_id, type, amount, balance_after, description)
            VALUES (p_to_account, 'transfer_in', p_amount, v_to_balance,
                    CONCAT('Transfer from ', v_from_acc, ': ', IFNULL(p_description, '')));

        SELECT v_from_balance AS from_balance, v_to_balance AS to_balance;
    END IF;
END //

-- Get accounts for a user
CREATE PROCEDURE sp_get_user_accounts(IN p_user_id INT)
BEGIN
    SELECT * FROM accounts WHERE user_id = p_user_id ORDER BY created_at DESC;
END //

-- Get transaction history for an account
CREATE PROCEDURE sp_get_transactions(IN p_account_id INT)
BEGIN
    SELECT * FROM transactions WHERE account_id = p_account_id ORDER BY created_at DESC;
END //

-- Get all active accounts (for transfer dropdowns)
CREATE PROCEDURE sp_get_all_active_accounts()
BEGIN
    SELECT a.id, a.account_number, a.balance, u.name AS user_name
        FROM accounts a JOIN users u ON a.user_id = u.id
        WHERE a.status = 'active' ORDER BY u.name, a.account_number;
END //

DELIMITER ;
