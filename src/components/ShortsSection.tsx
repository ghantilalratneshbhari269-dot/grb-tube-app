                      <ChevronsDown className="h-5 w-5"/>
                    </span>
                    <span className="text-[10px] font-bold">{autoNext ? 'Auto ON' : 'Auto OFF'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMuted((m) => !m)}
                    className="flex flex-col items-center gap-1 text-white active:scale-90"
                  >
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-black/55 backdrop-blur-sm">
                      {muted ? <VolumeX className="h-5 w-5 text-red-400"/> : <Volume2 className="h-5 w-5 text-cyan-300"/>}
                    </span>
                    <span className="text-[10px] font-bold">{muted ? 'म्यूट' : 'आवाज़'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => shareShort(item)}
                    className="flex flex-col items-center gap-1 text-white active:scale-90"
                  >
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-black/55 backdrop-blur-sm">
                      <Share2 className="h-5 w-5 text-white"/>
                    </span>
                    <span className="text-[10px] font-bold">शेयर</span>
                  </button>
                </div>

                <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/90 via-black/45 to-transparent px-3 pb-20 pt-10 pr-16">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-xs font-extrabold text-cyan-300">@{item.channel}</p>
                    <button
                      type="button"
                      onClick={() => toggleFollow(item.channel)}
                      className={`pointer-events-auto flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold transition active:scale-95 ${
                        isFollowed
                          ? 'border border-cyan-400/60 bg-cyan-400/20 text-cyan-200'
                          : 'bg-white text-black'
                      }`}
                    >
                      {isFollowed ? (
                        <>
                          <Check className="h-3 w-3"/> Following
                        </>
                      ) : (
                        <>
                          <UserPlus className="h-3 w-3"/> फॉलो
                        </>
                      )}
                    </button>
                    {item.duration ? (
                      <span className="rounded bg-white/15 px-1.5 py-0.5 text-[9px] font-bold text-zinc-200">
                        {formatSeconds(item.duration)}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs font-semibold leading-snug text-white">{item.title}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
