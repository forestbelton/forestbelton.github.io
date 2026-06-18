---
title: "Dynamic interrupt vectors"
description: "A clever technique for handling interrupts"
pubDate: 2026-06-17
tags: ["gameboy"]
---

Recently, I have been [attempting a full disassembly](https://github.com/forestbelton/mre) of [Monster Rancher Explorer](https://en.wikipedia.org/wiki/Monster_Rancher_Explorer) for the Game Boy Color. This has been a fruitful exercise in my reverse engineering skills on a game I loved growing up. I also finally beat it, which child-me thought was impossible. Who says you must get worse at games as you age?

There are a lot of clever tricks within the code &mdash; way more than I expected for programmers of an obscure game from almost 30 years ago. The game has several compact data representations of systems that could essentially be described as miniature virtual machines. Screens that appear as a single background are often a mixture of background and sprite data, combined to overcome palette limitations of the Game Boy Color. But the area I want to focus on today has to do with its interrupt service routines.

## Interrupts

So what is an interrupt, anyways? [Wikipedia](https://en.wikipedia.org/wiki/Interrupt) has this to say:

> An interrupt is a request for the processor to interrupt currently executing code (when permitted), so that the event can be processed in a timely manner. If the request is accepted, the processor will suspend its current activities, save its state, and execute a function called an interrupt handler (or an interrupt service routine, ISR) to deal with the event.

The Game Boy[^1] supports several hardware interrupts, listed below. If the interrupt is [enabled](https://gbdev.io/pandocs/Interrupts.html#ffff--ie-interrupt-enable), then an interrupt request signal will trigger the [interrupt service routine](https://en.wikipedia.org/wiki/Interrupt_handler) (ISR). This works by jumping to a predefined ISR location for the specific interrupt that fired:

| Interrupt | Address |
| --------- | ------- |
| VBlank    | `$0040` |
| STAT      | `$0048` |
| Timer     | `$0050` |
| Serial    | `$0058` |
| Joypad    | `$0060` |

You may notice that each ISR only has 8 bytes available for code[^2]. Since each instruction is 1-3 bytes long, this doesn't leave a lot of space for logic to handle the interrupt! Because of this, ISRs are usually a jump to another location that has more space available. An absolute jump to `$ABCD` encodes to `C3 CD AB` which easily fits within the 8 bytes of working space.

## Interrupt registration

Monster Rancher Explorer performs different operations in its ISRs depending on the state of the game. For example, when exchanging user-created rooms via link cable, serial interrupt handling is different depending on the current state of the transfer.

On a limited system like the Game Boy, every instruction matters. Instead of adding a branch for every different situation within the ISR, the target of the ISR is instead swapped out dynamically. This means that the pointer holding the reference to the ISR must live in RAM, as `$0000-$7fff` is mapped to ROM and therefore cannot be written to.

## Dynamic interrupts

You _could_ just store the pointer somewhere in WRAM (`$c000`-`$dfff`) and load it into HL before performing an indirect jump. In assembly, this would be:

```gbz80
ld a, [$c000] ; (4 cycles) Load from $c000 (start of WRAM)
ld l, a       ; (1 cycle ) Store low byte in L
ld a, [$c001] ; (4 cycles) Load from $c001
ld h, a       ; (1 cycle ) Store high byte in H
jp hl         ; (1 cycle ) Jump to address pointed to by HL
```

But this is 9 bytes: too big to store at the ISR address! We could create a "middleware" subroutine that the ISR dispatches to in order to work around this limitation. However, there is an even better way: store the pointer in High RAM (HRAM). The Game Boy has specialized instructions for manipulating values in HRAM that are more compact than poking an arbitrary address. The code becomes:

```gbz80
ldh a, [$80]  ; (3 cycles) Load from $ff80 (start of HRAM)
ld l, a       ; (1 cycles) Store low byte in L
ldh a, [$81]  ; (3 cycles) Load from $ff81
ld h, a       ; (1 cycle ) Store high byte in H
jp hl         ; (1 cycle ) Jump to address pointed to by HL
```

This is 7 bytes, which _can_ be stored at the ISR address. Nothing too extraordinary here &mdash; a standard solution I would have probably come up with on my own. The fun part is in what follows.

## The clever trick

What if instead of storing a pointer in HRAM, we stored code? As noted above, `JP $HILO` encodes to `C3 LO HI`. We store `$c3` at `$ff80` and the pointer in the following two bytes:

```
            $ff80    $ff81    $ff82
          ┌────────┬────────┬────────┐
HRAM      │   C3   │   LO   │   HI   │
          └────────┴────────┴────────┘
              │               └── address of the real ISR (LO, then HI)
              └── C3 = the "JP" opcode
```

At the cost of an extra byte in HRAM, we can vastly simplify the ISR:

```gbz80
jp $ff80      ; (4 cycles) Jump to $ff80

; At ff80
jp $HILO      ; (4 cycles) Jump to dynamic ISR
```

This brings the ISR down to 3 bytes, which is less than half the size! But the real win comes from the number of CPU cycles required for ISR dispatch. This "trick" only takes 8 cycles to get to the dynamically registered ISR, compared to 9 cycles from the previous HRAM-based solution. When handling an [HBlank](https://en.wikipedia.org/wiki/Horizontal_blanking_interval) or [VBlank](https://en.wikipedia.org/wiki/Vertical_blanking_interval) interrupt, this could actually make a difference[^3].

## Conclusion

Most of the time, these kinds of micro optimizations rarely matter. In 2026, compute is cheap and the dominating factors are mostly algorithmic complexity and memory locality. But in the era of the Game Boy, which had a 4.194304 MHz clock, micro optimizations often became essential to program execution: either to make it run fast enough or to fit within the limited amount of ROM space.

Operating in a system with constraints can actually lead to [exceptional creativity](https://en.wikipedia.org/wiki/Creative_limitation). That's part of what makes writing (and reading) code for the Game Boy so much fun: clever solutions like this abound, producing a marvelling effect. Dynamic ISR registration is a small piece of a much larger mosaic of clever machinery introduced to solve **real** problems from this bygone era.

[^1]: The Game Boy and Game Boy Color have extremely similar hardware. I will refer to both as the Game Boy here for simplicity.

[^2]: The exception is the Joypad ISR, which could technically extend all the way to `$0100`, where the cartridge header is mapped.

[^3]: Data can only be written to Game Boy VRAM when the LCD is off or during HBlank/VBlank periods, which both take a very small number of cycles to complete.
