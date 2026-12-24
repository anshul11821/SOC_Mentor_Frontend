/**
 * The name and tactic of every ATT&CK technique a task carries, from MITRE's own data (enterprise-attack 20.2, read
 * 24 Dec 2026). One that serves several tactics is listed once, under the first in MITRE's matrix order. A technique
 * a new task brings that is not here still shows, by its id, under "Other techniques".
 */
export const TACTICS: [string, [string, string][]][] = [
  ["Reconnaissance", [["T1595", "Active Scanning"]]],
  ["Initial Access", [["T1078", "Valid Accounts"], ["T1078.004", "Cloud Accounts"], ["T1190", "Exploit Public-Facing Application"], ["T1566.001", "Spearphishing Attachment"], ["T1566.002", "Spearphishing Link"]]],
  ["Execution", [["T1053.003", "Cron"], ["T1059", "Command and Scripting Interpreter"], ["T1204", "User Execution"], ["T1204.002", "Malicious File"], ["T1569.002", "Service Execution"], ["T1698", "Indirect Prompt Injection"]]],
  ["Persistence", [["T1098.002", "Additional Email Delegate Permissions"], ["T1098.003", "Additional Cloud Roles"], ["T1098.004", "SSH Authorized Keys"], ["T1098.005", "Device Registration"], ["T1505.003", "Web Shell"], ["T1543.002", "Systemd Service"], ["T1543.003", "Windows Service"], ["T1547", "Boot or Logon Autostart Execution"], ["T1547.001", "Registry Run Keys / Startup Folder"]]],
  ["Stealth", [["T1218", "System Binary Proxy Execution"], ["T1564.008", "Email Hiding Rules"], ["T1684.001", "Impersonation"]]],
  ["Credential Access", [["T1110", "Brute Force"], ["T1110.001", "Password Guessing"], ["T1110.003", "Password Spraying"], ["T1110.004", "Credential Stuffing"], ["T1528", "Steal Application Access Token"], ["T1539", "Steal Web Session Cookie"], ["T1621", "Multi-Factor Authentication Request Generation"]]],
  ["Lateral Movement", [["T1021.002", "SMB/Windows Admin Shares"], ["T1550.004", "Web Session Cookie"]]],
  ["Collection", [["T1114.003", "Email Forwarding Rule"], ["T1213", "Data from Information Repositories"], ["T1530", "Data from Cloud Storage"]]],
  ["Command and Control", [["T1071", "Application Layer Protocol"], ["T1090", "Proxy"], ["T1571", "Non-Standard Port"]]],
  ["Exfiltration", [["T1052", "Exfiltration Over Physical Medium"], ["T1567", "Exfiltration Over Web Service"], ["T1700", "AI-Enabled Exfiltration"], ["TA0010", "Exfiltration (the whole tactic)"]]],
];
