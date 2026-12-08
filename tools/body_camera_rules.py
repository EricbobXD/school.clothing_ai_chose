"""Conservative 2-D clothing-silhouette heuristics, not anthropometry."""
import math
import statistics

VERSION = 'body-camera-prototype-1'

def blocked(code, message, points=None):
    return {'status':'adjust','code':code,'message':message,'points':points or [],'version':VERSION}

def assess(poses, silhouette, *, clothing='unknown', sharpness=100, brightness=128):
    """Normalized, aspect-corrected points: x,y,z,visibility,presence.

    silhouette contains mask bounds and central torso spans in image-height units.
    Thresholds are explicitly experimental; they are not population percentiles.
    """
    if not poses:
        return blocked('no_person','找不到完整人物。請後退，讓頭頂與鞋底都進入畫面。')
    if len(poses) != 1:
        return blocked('multiple_people','畫面中偵測到多個人，請只留一人。')
    p=poses[0]
    required=[0,11,12,13,14,15,16,23,24,25,26,27,28,29,30,31,32]
    if len(p)!=33 or any(not all(math.isfinite(float(p[i].get(k,float('nan')))) for k in ['x','y','z','visibility','presence']) for i in required):
        return blocked('invalid_pose','姿態資料不完整，請重新站定位。')
    overlay=[{'x':r['screen_x'],'y':r['y']} for r in p] if all('screen_x' in r for r in p) else []
    if any(min(p[i]['visibility'],p[i]['presence'])<.65 for i in required):
        return blocked('occluded','頭部、手腳或關節被遮住。請讓全身清楚入鏡。',overlay)
    if not silhouette or any(not math.isfinite(float(silhouette.get(k,float('nan')))) for k in ['left','right','top','bottom','upper','hip']):
        return blocked('silhouette_missing','輪廓不清楚。請換成與衣物有對比的背景。',overlay)
    s=silhouette
    if s['top']<.025 or s['bottom']>.975 or s['left']<.025 or s['right']>.975:
        return blocked('cropped','人物貼近畫面邊緣，可能被截斷；請後退並置中。',overlay)
    if not .53 <= s['bottom']-s['top'] <= .94:
        return blocked('distance','請調整距離，讓全身約佔畫面高度的六至九成。',overlay)
    if brightness<40 or brightness>225 or sharpness<18:
        return blocked('image_quality','畫面太暗、過曝或模糊。請補光、擦拭鏡頭並保持不動。',overlay)
    shoulder=math.hypot(p[11]['x']-p[12]['x'],p[11]['y']-p[12]['y'])
    hips=math.hypot(p[23]['x']-p[24]['x'],p[23]['y']-p[24]['y'])
    sy=(p[11]['y']+p[12]['y'])/2; hy=(p[23]['y']+p[24]['y'])/2
    torso=hy-sy; leg=(p[27]['y']+p[28]['y'])/2-hy
    if shoulder<=0 or hips<=0 or torso<=0 or leg<=0:
        return blocked('posture','請站直並正面朝向鏡頭。',overlay)
    if shoulder/torso<.6 or abs(p[11]['z']-p[12]['z'])/shoulder>.65 or abs(p[23]['z']-p[24]['z'])/hips>.8:
        return blocked('not_front','目前可能側身；請正面朝向鏡頭，手機保持垂直。',overlay)
    if abs(p[11]['y']-p[12]['y'])/shoulder>.15 or abs(p[23]['y']-p[24]['y'])/hips>.18:
        return blocked('tilted','請放平鏡頭、雙肩自然放平，不要歪身。',overlay)
    if any(p[i]['y']<sy+torso*.3 for i in [15,16]):
        return blocked('arms','請放下手臂，雙手與腰部稍微分開。',overlay)
    left=min(p[11]['x'],p[12]['x'],p[23]['x'],p[24]['x'])
    right=max(p[11]['x'],p[12]['x'],p[23]['x'],p[24]['x'])
    if min(p[15]['x'],p[16]['x'])>left-.025 or max(p[15]['x'],p[16]['x'])<right+.025:
        return blocked('arms','手臂遮住腰側輪廓；請雙手自然垂下、稍微離開身體。',overlay)
    for hip,knee,ankle in [(23,25,27),(24,26,28)]:
        t=(p[knee]['y']-p[hip]['y'])/(p[ankle]['y']-p[hip]['y'] or 1)
        if not .25<t<.78 or abs(p[knee]['x']-(p[hip]['x']+t*(p[ankle]['x']-p[hip]['x'])))>leg*.15:
            return blocked('bent_legs','請站直、雙腳自然分開，不要蹲坐或交叉雙腿。',overlay)
    if clothing!='close':
        return blocked('clothing','請穿能看出肩、腰與髖部輪廓的合身衣褲；寬鬆外套、長裙或不確定時暫不分析。',overlay)
    if s['upper']<=0 or s['hip']<=0 or s['upper']/shoulder>1.65 or s['hip']/hips>2.4:
        return blocked('clothing_outline','衣物或手臂可能撐大輪廓。請換成可見輪廓的合身衣褲，雙手稍離身體後重試。',overlay)
    ratio=s['upper']/s['hip']; axis=leg/torso
    if not .65<ratio<1.7 or not .75<axis<2.5:
        return blocked('uncertain','這次輪廓或透視差異太大，無法穩妥分析；請將鏡頭放在腰部附近並保持水平。',overlay)
    shape='upper' if ratio>1.12 else 'lower' if ratio<.9 else 'balanced'
    return {'status':'sample','code':'steady','message':'姿態可供粗略參考，請保持不動。','points':overlay,
            'metrics':{'outlineRatio':ratio,'legTorsoRatio':axis},'shape':shape,'version':VERSION}

def summarize(samples):
    """At least six consecutive valid frames, reject unstable projections."""
    if len(samples)<6 or any(s.get('status')!='sample' for s in samples):
        return blocked('insufficient','請維持合適姿態，重新收集連續畫面。')
    ratios=[s['metrics']['outlineRatio'] for s in samples]
    axes=[s['metrics']['legTorsoRatio'] for s in samples]
    if any(not math.isfinite(x) for x in ratios+axes) or max(ratios)-min(ratios)>.12 or max(axes)-min(axes)>.2:
        return blocked('unstable','輪廓仍在變動，請保持不動並確認衣物沒有飄動。')
    ratio=statistics.median(ratios);axis=statistics.median(axes)
    if ratio>1.12:
        title='可見上半身輪廓較寬';shape='平衡肩線'
        tips=['若想平衡上下輪廓，可試直筒或寬版下身。','上衣選自然肩線，配合你喜歡的風格即可。']
    elif ratio<.9:
        title='可見下半身輪廓較寬';shape='自然'
        tips=['若想增加上半身存在感，可試有結構的肩線或淺色上衣。','下身保留舒適活動量，試穿直筒或順身剪裁。']
    else:
        title='可見上下輪廓較接近';shape='自然'
        tips=['可從場合與穿著偏好出發，嘗試不同上下身份量。','想強調腰線時，可自選紮衣或合身剪裁。']
    if axis<1.2:
        tips.append('若想呈現較長下身比例，可試高腰下身與較短的上衣；以試穿效果為準。')
    tips.append('鏡頭透視與衣物都會改變結果；這不是身體尺寸或身材定型。')
    return {'status':'complete','title':title,'suggestedPreference':shape,'tips':tips,'version':VERSION,
            'basis':'二維可見輪廓與姿態關節，非體脂、腰圍或真實肩髖測量。',
            'metrics':{'outlineRatio':round(ratio,3),'legTorsoRatio':round(axis,3)}}
