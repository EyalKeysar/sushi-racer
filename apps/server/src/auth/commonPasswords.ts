/**
 * Passwords that top every leaked-password list, kept in the code so the check works offline.
 * Only entries of at least PASSWORD_MIN (8) characters matter; compared in lower case.
 */
const COMMON = `
12345678 123456789 1234567890 12345678910 123123123 1234512345 11111111 111111111 00000000
000000000 0000000000 87654321 987654321 9876543210 11223344 12341234 123qweasd 1qaz2wsx
1q2w3e4r 1q2w3e4r5t 1q2w3e4r5t6y q1w2e3r4 q1w2e3r4t5 qwertyui qwertyuiop qwerty123
qwerty12 qwerty1234 qwertyqwerty asdfghjk asdfghjkl asdf1234 zxcvbnm1 zxcvbnmm 1qazxsw2
zaq12wsx zaq1zaq1 password password1 password12 password123 password1234 passw0rd
p@ssw0rd p@ssword pa55word passwort motdepasse contrasena iloveyou iloveyou1 iloveyou2
letmein1 letmein123 welcome1 welcome123 welcome2024 welcome2025 welcome2026 sunshine
sunshine1 princess princess1 football football1 baseball basketball superman batman123
starwars trustno1 whatever michelle jennifer jordan23 charlie1 computer internet
master123 mustang1 shadow123 monkey123 dragon123 abcdefgh abcd1234 abc12345 abc123456
abcdefg1 aaaaaaaa aaaaaaaaa 88888888 99999999 66666666 55555555 22222222 12121212
11112222 qazwsxedc qweasdzxc 1234qwer qwer1234 asdfasdf changeme changeme1 default1
administrator admin123 admin1234 adminadmin root1234 test1234 testtest test12345
guest123 user1234 football123 soccer123 hockey123 freedom1 liverpool chelsea1 arsenal1
qwerty123456 1234567a a1234567 a12345678 1234abcd 7777777a 123abc123 secret123
summer2024 summer2025 summer2026 winter2024 winter2025 winter2026 spring2025 autumn2025
january1 iloveu123 loveyou1 lovelove 12qwaszx 159753456 123654789 147258369 741852963
mypassword yourpassword nopassword newpassword oldpassword thisismypassword
sushiracer sushiracer1 sushi123 sushisushi typingrace
`;

const SET = new Set(COMMON.split(/\s+/).filter(Boolean));

export function isCommonPassword(password: string): boolean {
  return SET.has(password.toLowerCase());
}
