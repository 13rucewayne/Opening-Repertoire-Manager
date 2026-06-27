---
name: Chess trainer move tree
description: Repertoire data model is a MoveNode tree stored under @chess_repertoires_v2; how navigation and branching work
---

The repertoire is stored as a tree of MoveNode objects (not flat lines):

```typescript
interface MoveNode { id, move: ChessMove, comment?, children: MoveNode[] }
interface RepertoireRoot { comment?, children: MoveNode[] }
interface Repertoire { id, name, color, root: RepertoireRoot, ... }
```

**Navigation**: `path: string[]` is an array of SAN strings (e.g. `["e4","e5","Nf3"]`). The context exposes `getChildrenAt(repId, path)` which traverses the tree to return the children at that position.

**Branching rules**:
- Opponent moves (not user's turn per `rep.color`): adding a different move at the same position creates a new variation silently
- User's moves: adding a different move requires confirmation and deletes the existing subtree

**Storage key**: `@chess_repertoires_v2` (changed from v1 `@chess_repertoires` when model changed from lines to tree)

**Why**: User wanted no named lines, variations for opponent, confirmation-protected user moves.

**How to apply**: Any new feature touching repertoire state should use the tree helpers in RepertoireContext (`addMoveAt`, `removeBranchAt`, `setCommentAt`). Never mutate root directly.
