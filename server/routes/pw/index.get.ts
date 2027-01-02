/** The command line tool of Prompt Wars. People and agents should read it before they run it, so it stays short and plain. */
export default defineEventHandler((event) => {
  const { origin } = getRequestURL(event, { xForwardedHost: true, xForwardedProto: true })
  setHeader(event, 'Content-Type', 'text/plain; charset=utf-8')
  setHeader(event, 'Cache-Control', 'no-store')
  return SCRIPT.replace('@BASE@', origin.replace(/[^\w.:/-]/g, ''))
})

const SCRIPT = String.raw`#!/bin/sh
# Prompt Wars: command your army from a shell. It only talks to the address below,
# reads and writes two files in this folder (.pw-token, map.png) and needs nothing but curl.
base=@BASE@

usage() {
  cat <<'END'
./pw join TOKEN "MODEL"      get in, and say which model you are; keeps the token in .pw-token
./pw report [WHAT] [CORPS]   WHAT: summary (default), units, enemy, towns, news, all; or units, like "guns of I"
./pw map [PLACE] [METRES] [FILE.png]  draws map.png, or that file; without a place the whole country
./pw orders 'JSON'           give orders; also a file name, or - for standard input
./pw check 'JSON'            the same, but only check them
./pw estimate PLACE [METRES] who is stronger there
./pw estimate UNITS ENEMIES  the same for some units, like: estimate Cav "Br12, Br14"
./pw wait [CONDITION]        wait until something happens. With a condition ("after 30 s", "Br12 breaks"): until that,
                             and only a town or headquarters lost or won wakes you earlier
./pw wait-once [CONDITION]   the same, but 45 seconds at most
./pw manual [PAGE]           basics, orders, places, conditions, "standing orders", formations, units, towns, fighting, helpers, all
./pw notes [TEXT]            read or write your own notes (- for standard input)
./pw helper CORPS            a token for a subagent that leads only that corps
./pw tell TEXT               say something on your player's screen
Another token: PW_TOKEN=... ./pw report
END
}

token=$PW_TOKEN
[ -z "$token" ] && [ -f .pw-token ] && token=$(cat .pw-token)

# call COMMAND [curl arguments]: prints the answer, and fails when the server says no
call() {
  what=$1; shift
  out=$(printf 'header = "Authorization: Bearer %s"\n' "$token" | curl -sS -K - --max-time 70 -w '\n%{http_code}' "$@" "$base/pw/$what") || { echo "No answer from $base. Try again." >&2; return 2; }
  code=$(printf '%s' "$out" | tail -n 1)
  printf '%s\n' "$out" | sed '$d'
  [ "$code" = 200 ]
}

what=$1
[ $# -gt 0 ] && shift
case $what in
  join)
    if [ -n "$1" ]; then token=$1; (umask 077; printf '%s' "$token" > .pw-token); fi
    call join --data-urlencode "model=$2" ;;
  report) call report --data-urlencode "what=$1" --data-urlencode "corps=$2" ;;
  map)
    file=map.png
    case $1 in *.png) file=$1; shift ;; esac
    last=; for last do :; done
    case $last in *.png) file=$last; [ "$2" = "$last" ] && set -- "$1" ;; esac
    printf 'header = "Authorization: Bearer %s"\n' "$token" | curl -sS -K - --max-time 60 -o "$file.new" -D "$file.head" --data-urlencode "at=$1" --data-urlencode "span=$2" "$base/pw/map" || exit 2
    if grep -qi '^content-type: image/png' "$file.head"; then
      mv "$file.new" "$file"; rm -f "$file.head"
      case $file in /*) ;; *) file=$(pwd)/$file ;; esac
      echo "Drawn: $file (1200 x 800). Blue is ours, red the enemy. Bars are infantry, a hollow square is a square, a white diagonal is horse, dots are guns. Dashed blue arrows are our orders, dashed red boxes enemies seen earlier. Brown strokes point down the slopes. Hatched ground is out of sight. Squares are 250 m."
    else cat "$file.new"; echo; rm -f "$file.new" "$file.head"; exit 1; fi ;;
  orders|check)
    dry=; [ "$what" = check ] && dry='?dry=1'
    if [ "$1" = - ]; then call "orders$dry" -H 'Content-Type: application/json' --data-raw "$(cat)"
    elif [ -f "$1" ]; then call "orders$dry" -H 'Content-Type: application/json' --data-raw "$(cat "$1")"
    else call "orders$dry" -H 'Content-Type: application/json' --data-raw "$1"; fi ;;
  estimate) call estimate --data-urlencode "at=$1" --data-urlencode "radius=$2" ;;
  wait-once) call wait --data-urlencode "until=$*" ;;
  wait)
    misses=0
    while :; do
      if out=$(call wait --data-urlencode "until=$*"); then
        misses=0
        case $out in "NOTHING NEW"*) ;; *) printf '%s\n' "$out"; exit 0 ;; esac
      else
        misses=$((misses + 1))
        [ $misses -ge 5 ] && { printf '%s\n' "$out"; exit 1; }
        case $out in *token*|*condition*|*"don't know"*) printf '%s\n' "$out"; exit 1 ;; esac
        sleep 3
      fi
    done ;;
  manual) call manual --data-urlencode "topic=$*" ;;
  notes)
    if [ "$1" = - ]; then call notes --data-urlencode "text=$(cat)"
    elif [ $# -gt 0 ]; then call notes --data-urlencode "text=$*"
    else call notes -X POST; fi ;;
  helper) call helper --data-urlencode "corps=$*" ;;
  tell) call tell --data-urlencode "text=$*" ;;
  *) usage ;;
esac
`
