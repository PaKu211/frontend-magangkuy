// Reusable scenery. The same view is cropped into a panorama on the directory.
export default function Landscape() {
  return (
    <svg
      viewBox="0 0 720 520"
      className="landscape"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id="sunset" x2="0" y2="1">
          <stop stopColor="#c3e9df" stopOpacity="0" />
          <stop offset=".38" stopColor="#fff2c6" />
          <stop offset=".8" stopColor="#ffc484" />
        </linearGradient>
        <linearGradient id="sun" x2="0" y2="1">
          <stop stopColor="#ffdb75" />
          <stop offset="1" stopColor="#ff9860" />
        </linearGradient>
        <linearGradient id="hill" x2=".85" y2=".6">
          <stop stopColor="#b6d776" />
          <stop offset="1" stopColor="#408d6d" />
        </linearGradient>
        <linearGradient id="near" x2=".7" y2=".8">
          <stop stopColor="#23796b" />
          <stop offset="1" stopColor="#073c43" />
        </linearGradient>
        <path
          id="pine"
          d="M0 0l-1-13-14 1 9-13-7 1 9-14-6 2 8-15-5 2L0-70l7 21-4-2 8 15-7-2 10 14-7-1 9 13-14-1L2 0Z"
        />
        <path id="bird" d="M-15-5Q-5-5 0 2Q3-6 14-9Q4-4 1 6H-1Q-5-1-15-5Z" />
        <path
          id="cloud"
          d="M0 0q9-12 33-11 19-35 52-21 28-39 74-9 24-1 41 23 39 1 55 18Z"
        />
        <g id="grove">
          {Array.from({ length: 24 }, (_, i) => (
            <use
              key={i}
              href="#pine"
              transform={
                "translate(" +
                i * 8 +
                " " +
                Math.round(4 * Math.sin(i)) +
                ") scale(" +
                (0.26 + ((i * 17) % 11) / 28) +
                ")"
              }
            />
          ))}
        </g>
        <g id="grass">
          <path d="M0 0Q-4-12-16-18Q-5-15 0-9L-2-26 4-10Q8-19 18-22L6 0Z" />
        </g>
      </defs>
      <path fill="url(#sunset)" d="M0 0H720V520H0Z" />
      <circle cx="491" cy="159" r="104" fill="#fff6cd" opacity=".45" />
      <circle cx="491" cy="159" r="76" fill="url(#sun)" />
      <g fill="#fffdf0" opacity=".85">
        <use href="#cloud" transform="translate(-26 134) scale(.86 .65)" />
        <use href="#cloud" transform="translate(543 97) scale(.8 .56)" />
        <use href="#cloud" transform="translate(250 119) scale(.4 .26)" />
        <path d="M0 147h171l43 3H0ZM458 141h102l24 3H451ZM549 109h140l-38 3H538Z" />
      </g>
      <g fill="#174849">
        <use href="#bird" transform="translate(336 65) scale(.85)" />
        <use href="#bird" transform="translate(372 45) scale(.55)" />
        <use href="#bird" transform="translate(392 67) scale(.4)" />
      </g>
      <path
        fill="#b5d6bd"
        d="M0 156l55 28 66-21 47 17 54-21 34 9 63-31 42 29 28 6 32 19 50-18 39 11 46-17 40 13 50-34 74-13V320H0Z"
      />
      <path
        fill="#78b5a7"
        d="M0 128l91 43 38 7 22 11 45 7 73 33 39-17 55 9 45-21 42 9 45-18 45 9 66-44 45-9 69-34V360H0Z"
      />
      <path
        fill="#448f88"
        d="M0 178q75 1 154 31t179 47l81-16 67-4 112-47 127-20V349H0Z"
      />
      <path fill="#237371" d="M0 183l58 20 72 5 64 26 71 14 111 33-109 57H0Z" />
      <path fill="#f8e6aa" d="M141 288q201-10 291-26l166 15-301 103Z" />
      <path
        fill="#589f85"
        d="M720 192q-87 1-170 36t-176 43l117 3-119 11-96 32 444 69Z"
      />
      <path fill="#397e71" d="M720 200Q585 226 547 257T343 325L720 405Z" />
      <g fill="#237371">
        <use href="#grove" transform="translate(7 193) rotate(16)" />
        <use
          href="#grove"
          transform="translate(146 233) scale(.72) rotate(14)"
        />
      </g>
      <g fill="#397e71">
        <use href="#grove" transform="translate(536 266) rotate(-18)" />
      </g>
      <path fill="#10585a" d="M0 238Q53 218 155 263T365 312L210 413H0Z" />
      <g fill="#10585a">
        <use
          href="#grove"
          transform="translate(-3 239) rotate(13) scale(1.3)"
        />
        <use
          href="#grove"
          transform="translate(153 277) rotate(18) scale(.66)"
        />
      </g>
      <path
        fill="url(#hill)"
        d="M0 300Q160 281 308 322Q436 352 517 317T720 279V520H0Z"
      />
      <path fill="#87b364" d="M0 321Q151 295 329 350L270 399 0 415Z" />
      <path
        fill="#fbe3a3"
        d="M333 320Q494 332 391 358T261 401L74 433Q130 378 328 357T333 320Z"
      />
      <path
        fill="url(#near)"
        d="M720 266Q652 272 586 318Q497 377 316 381T0 456V520H720Z"
      />
      <g fill="#14625e">
        <use
          href="#grove"
          transform="translate(565 341) rotate(-23) scale(1.12)"
        />
        <use href="#pine" transform="translate(644 313) scale(1.65)" />
        <use href="#pine" transform="translate(686 304) scale(2.5)" />
      </g>
      <path fill="#155e57" d="M0 349Q164 345 303 408T612 520H0Z" />
      <path fill="#a9c962" d="M0 343Q93 321 232 376Q90 344 0 373Z" />
      <path
        fill="#093f46"
        d="M0 520V420Q150 442 254 430Q460 410 542 374T720 355V520Z"
      />
      <path
        fill="#c9d874"
        d="M0 520Q49 440 285 424T503 389Q485 378 400 376Q648 372 518 410Q478 423 329 444T145 520Z"
      />
      <path
        fill="#ffe4a3"
        d="M0 520Q65 440 282 427T505 390Q534 408 317 434T117 520Z"
      />
      <g transform="translate(442 385) scale(1.12)">
        <ellipse cy="0" rx="38" ry="3" fill="#104a44" />
        <path
          fill="#112f3a"
          d="M-18-58H14L9-32 18-4 8-3-4-31-8-12-14-2-23-4-16-31Z"
        />
        <path fill="#092c36" d="M-24-7l10 2-1 5h-17q-1-4 8-7M8-7h10l8 5v2H8Z" />
        <path fill="#ffae70" d="M-10-106h17l-1 17h-16Z" />
        <path fill="#0f3440" d="M-11-100q-6-8 1-15t17-1q6 3 2 13l-4 6h-14Z" />
        <path fill="#ec672f" d="M-12-108q-1-15 11-15 13 0 13 14l7 2-8 2Z" />
        <path
          fill="#ff8d42"
          d="M-12-99Q8-107 15-93l9 29-6 3-9-18 6 26-33 1-1-27-6 19-7-2 7-29Z"
        />
        <path fill="#cb522a" d="M-21-93l13-7 20 6-6 10-15 4Z" />
        <path
          fill="#163b46"
          d="M-18-91q11-6 22 0l6 24q0 10-8 10h-20q-8-2-6-11Z"
        />
        <rect x="-21" y="-89" width="24" height="20" rx="6" fill="#2b6664" />
        <rect x="-21" y="-72" width="26" height="12" rx="4" fill="#235555" />
        <path fill="#ffd275" d="M-11-82h6v4h-6Z" />
        <path stroke="#183a3e" strokeWidth="2" d="M23-70l10 66" />
        <path fill="#ffbc7d" d="M18-62l7-3 1 6-6 2Zm-50 0 6 1-1 5-5-1Z" />
      </g>
      <g fill="#083a42">
        {[
          [14, 393, 3.5],
          [59, 374, 2.4],
          [105, 390, 1.66],
          [148, 386, 1.08],
          [696, 440, 3.9],
          [633, 437, 2.3],
          [591, 417, 1.5],
        ].map(([x, y, z]) => (
          <use
            key={x}
            href="#pine"
            transform={"translate(" + x + " " + y + ") scale(" + z + ")"}
          />
        ))}
      </g>
      <path
        fill="#07353c"
        d="M0 363Q101 345 201 431L0 480ZM720 359Q555 365 333 520H720Z"
      />
      {Array.from({ length: 47 }, (_, i) => {
        let x = (i * 139) % 720,
          y = 450 + ((i * 43) % 90);
        return (
          <use
            href="#grass"
            key={i}
            fill={["#29675b", "#629466", "#12524e"][i % 3]}
            transform={
              "translate(" +
              x +
              " " +
              (x < 230 ? y - 98 : y) +
              ") scale(" +
              ((i % 4) + 1) / 4 +
              ")"
            }
          />
        );
      })}
      <g fill="#ffcb70">
        {Array.from({ length: 24 }, (_, i) => (
          <circle
            key={i}
            cx={i % 2 ? 560 + ((i * 63) % 160) : (i * 27) % 132}
            cy={i % 2 ? 423 + ((i * 33) % 90) : 385 + ((i * 27) % 61)}
            r={1.7 + (i % 3) * 0.7}
          />
        ))}
      </g>
    </svg>
  );
}
