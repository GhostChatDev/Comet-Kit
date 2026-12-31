// main.gd of the Godot project that Make saves: the hero, played with keys, a gamepad or a finger.
export const GAME = `extends Node2D
## Your hero, ready to play. Arrows, a stick or a held finger walk; Shift or R1 runs.
## Space jumps, X or a tap strikes, Z dashes, H is hurt, V wins.
## Copy sheet_sprite.gd, hero.png and hero.json into your own game.

const KEYS := {KEY_SPACE: "jump", KEY_X: "strike", KEY_Z: "dash", KEY_H: "hurt", KEY_V: "win"}
const BUTTONS := {JOY_BUTTON_A: "jump", JOY_BUTTON_X: "strike", JOY_BUTTON_B: "dash", JOY_BUTTON_Y: "win"}
const HOLD := 180  # ms a finger rests before the hero walks to it; a shorter touch strikes
const DASH := 420.0  # px a second while the dash lunges
const HEADINGS := {"left": Vector2.LEFT, "right": Vector2.RIGHT, "up": Vector2.UP, "down": Vector2.DOWN}

var hero: AnimatedSprite2D
var view := "down"
var clip := "idle"
var once := {}  # move -> true when it plays one time
var travel := {}  # move -> px to move after each picture, so walking feet do not slide
var switching := false
var held_since := -1
var finger := Vector2.ZERO


func _ready() -> void:
\thero = preload("res://sheet_sprite.gd").new()
\thero.load_sheet("res://hero.png", "res://hero.json")
\tfor row: Dictionary in hero.rows:
\t\tonce[row["clip"]] = not row.get("loop", true)
\t\ttravel[row["clip"]] = row.get("travel", [])
\t\thero.sprite_frames.set_animation_loop(hero.row_name(row["view"], row["clip"]), row.get("loop", true))
\thero.position = get_viewport_rect().size / 2
\thero.scale = Vector2(3, 3)
\tadd_child(hero)
\thero.frame_changed.connect(_step)
\thero.animation_finished.connect(_play.bind("idle"))
\tvar help := Label.new()
\thelp.text = "Arrows: walk   Shift: run   Space: jump   X: strike   Z: dash   H: hurt   V: win"
\thelp.position = Vector2(16, 16)
\tadd_child(help)
\t_play("idle")


func _play(next: String) -> void:
\tswitching = true  # changing the row is not a step
\tclip = next
\thero.play_row(view, next)
\tswitching = false


func act(move: String) -> void:
\tif not once.get(clip, false):
\t\t_play(move)


func _process(delta: float) -> void:
\tif clip == "dash" and hero.frame >= 3 and hero.frame <= 8:  # the pictures where it lunges
\t\t_move(HEADINGS[view] * DASH * delta)
\tif once.get(clip, false):
\t\treturn  # a blow or a jump ends before the next move
\tvar way := Input.get_vector("ui_left", "ui_right", "ui_up", "ui_down")
\tif held_since >= 0 and Time.get_ticks_msec() - held_since > HOLD:
\t\tvar to := finger - hero.position
\t\tway = to.normalized() if to.length() > 24.0 else Vector2.ZERO
\tvar next := "idle"
\tvar facing := view
\tif way != Vector2.ZERO:
\t\tif absf(way.x) >= absf(way.y):
\t\t\tfacing = "left" if way.x < 0 else "right"
\t\telse:
\t\t\tfacing = "up" if way.y < 0 else "down"
\t\tvar fast := Input.is_key_pressed(KEY_SHIFT) or Input.is_joy_button_pressed(0, JOY_BUTTON_RIGHT_SHOULDER)
\t\tnext = "run" if fast else "walk"
\tif next != clip or facing != view:
\t\tview = facing
\t\t_play(next)


## Move by what the sheet says after each picture, so the feet do not slide.
func _step() -> void:
\tvar steps: Array = travel.get(clip, [])
\tif switching or steps.is_empty():
\t\treturn
\tvar step: float = steps[posmod(hero.frame - 1, steps.size())] * hero.scale.x
\tmatch view:
\t\t"left": hero.position.x = hero.position.x - step
\t\t"right": hero.position.x = hero.position.x + step
\t\t"up": hero.position.y = hero.position.y - step
\t\t"down": hero.position.y = hero.position.y + step
\t_move(Vector2.ZERO)


## Move the hero, coming back on the other side when it leaves the screen.
func _move(by: Vector2) -> void:
\thero.position += by
\tvar screen := get_viewport_rect().size
\thero.position = Vector2(fposmod(hero.position.x, screen.x), fposmod(hero.position.y, screen.y))


func _unhandled_input(event: InputEvent) -> void:
\tif event is InputEventKey and event.pressed and not event.echo and KEYS.has(event.keycode):
\t\tact(KEYS[event.keycode])
\telif event is InputEventJoypadButton and event.pressed and BUTTONS.has(event.button_index):
\t\tact(BUTTONS[event.button_index])
\telif event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT:  # a finger too
\t\tif event.pressed:
\t\t\theld_since = Time.get_ticks_msec()
\t\t\tfinger = event.position
\t\telse:
\t\t\tif Time.get_ticks_msec() - held_since <= HOLD:
\t\t\t\tact("strike")
\t\t\theld_since = -1
\telif event is InputEventMouseMotion and held_since >= 0:
\t\tfinger = event.position
`;
