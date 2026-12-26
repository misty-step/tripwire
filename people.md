# Who plays Tripwire

It cannot have: Real players, live rooms, production accounts or outbound sign-in email. Solo practice has scripted friends and two turns. It cannot demonstrate a real host handoff, shared Wi-Fi traffic or a live AI response.

## Trying the game before friends arrive

You have five minutes and a laptop. Watch enough of the film with captions to decide whether your friends will like it. Try a round alone. You said “shoes” and someone predicted “sneakers”. Work out who gets the point. When Wren takes a turn, try predicting something off the list. Send your friends the film without starting a room.
On: a computer
Cares about: mobile/4, mobile/1, rules/1, rules/2, rules/3, rules/4

## Hosting game night

Three friends are ready and a fourth is running late. Get everyone playing on their phones without signing up. One friend needs the code read aloud. You want to try the shorter clock. Two people insist their predictions mean the same thing. Settle the score, explain the winner and get the latecomer into another game with fresh topics.
On: a phone
Cares about: rooms/1, rooms/2, mobile/2, rules/1, rules/2, rules/3, rules/4, optional-player-accounts/1

## Playing on a small phone

Try the talking mouths while you wait for a friend’s invitation. Join from the link. Midway through your first turn, open Settings to quiet your phone so you can hear the speaker. You wrote a long inside joke and want to double-check it without showing anyone. A call interrupts the game and your browser reloads. Get back to your seat. On the train home, try another practice round after the signal drops.
On: a phone
Cares about: mobile/1, mobile/2, mobile/5, mobile/6, rooms/3, rooms/5, rules/1

## Coming back next Friday

You played as a guest last week. Before creating an account, find out what Tripwire keeps and how to ask for deletion. You want your nickname and results on a second device. Tonight someone else hosts. See whether your group gets new topics and whether you can keep your score when you sign in after the game.
On: a phone
Cares about: legal-privacy-and-terms/1, optional-player-accounts/1, rooms/2, rooms/5, rules/4

## What holds the rest

- rules/5: Use test/grouping.test.js to delay a model reply past Rush, check the merged suggestions and current host, then try a scored turn and an expired room. Check the comparison budget and the data sent to the model.
- rooms/4: Use test/rate-limit.test.js to poll two eight-seat rooms from one IP and probe unknown codes. In a browser, force a 429 and watch polling slow down and recover with the same seat.
- mobile/3: Use test/offline.test.js to check the cache and network fallback. Disconnect after loading the game and verify that practice still works while a multiplayer action cannot commit.
