# Skak-opgaver (rå ideer)

Hver `## N.`-sektion bliver et issue med labelen **Ideas** via `scripts/create-chess-issues.sh`. Skriv dem bevidst groft: AI-trinnet skal selv lave specifikationen. Tech: Node.js (ren JavaScript, `node --test`), kode i `chess/`.

## 1. Board and pieces
Represent the chess board and all pieces with the standard starting position. Be able to print the board as text. Tests for the starting position.

## 2. Basic legal moves
Move generation for every piece type (no castling, en passant or promotion yet). Pieces cannot jump or capture own pieces, except knights jump. Depends on 1.

## 3. Check, checkmate and stalemate
A move that leaves your own king in check is illegal. Detect check, checkmate and stalemate. Depends on 2.

## 4. Special moves
Castling, en passant and pawn promotion with all the rules. Depends on 3.

## 5. Save and load games
Save a game to a file and load it again. Use a simple format (PGN or JSON, you choose and say why). Depends on 3.

## 6. Game clock
Add a chess clock with time per player and optional increment. Player loses on time. Must be testable without waiting in real time. Depends on 3.

## 7. Playable command line game
A text interface where two humans play by typing moves such as e2e4. Illegal moves give a clear message. Depends on 4.

## 8. Computer opponent: random
A computer player that picks a random legal move. Choose white or black. Depends on 7.

## 9. Computer opponent: minimax
A stronger computer player with minimax and alpha-beta pruning, adjustable depth. Depends on 8.

## 10. Game statistics
Track results per player: wins, losses, draws, average game length. Store persistently. Depends on 5.

## 11. Rating
Calculate an Elo rating for each player after every game and show a simple leaderboard. Depends on 10.
