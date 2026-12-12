"""Kairos at the TWB AI Hackathon 2026: the pitch script, timing, questions and Drive links.

The script is the APWEN finale script, except slide 2, which uses the team's new wording (11 December).
Keep the supplied wording; only fix objectively clear grammar. Never hand-edit public/pitch.html:
change this file and run `npm run pitch:build`.
"""
from pathlib import Path
import json

HERE = Path(__file__).resolve().parent
DEMO = json.loads((HERE / 'demo.json').read_text())
QA = json.loads((HERE / 'questions.json').read_text())
DRIVE = json.loads((HERE / 'drive.json').read_text())

TEAM = 'Sokenu Abigail · Omohuma Miracle · Ndujekwu Ugochukwu'
PRESENTERS = {
    'ugochukwu': {'name': 'Ugochukwu', 'full_name': 'Ndujekwu Ugochukwu'},
    'miracle': {'name': 'Miracle', 'full_name': 'Omohuma Miracle'},
}
DEFAULT_PRESENTER = 'ugochukwu'
ALLOWANCE_SECONDS = 360  # six minutes, demo included


def section(title, paragraphs, cue, **extra):
    return dict(title=title, paragraphs=paragraphs, cue=cue, **extra)


SLIDES = [
    section('Transparent giving for Nigeria', [
        'Good day, everyone. My name is Omohuma Miracle, presenting on behalf of Team Kairos.',
        'We built Kairos, which is a transparent giving platform where every naira that you give can be watched until it reaches the need it was given for.',
    ], 'Introduce yourself. Keep the opening in the supplied wording.'),
    section('A transfer succeeds. The doubt stays.', [
        "Our school fees went up recently, and a final year student who couldn't afford it posted an appeal so he wouldn't drop out. People gave. But then more posts appeared, and my friends and I started to wonder if they were all real, because the screenshots looked identical and very easy to edit.",
        'Over 63% of Nigerians are living in poverty and sometimes depend on the goodwill of others to access a need and many times people really want to help.',
        "But dishonest people have made skepticism the rational response, and so potential donors hold back even when the plea is legitimate, and real needs go unmet. The missing piece is not compassion. It's a trusted middle layer.",
    ], 'Let the school-fees story land, then point to the 133M card when you give the 63%. Source: NBS Multidimensional Poverty Index 2022.'),
    section('How Kairos works.', [
        'Kairos is that trusted middle layer.',
        'As we will see in the demo, our AI interviewer first guides the organizer to create the cause and publish it.',
        'Second, everyone can easily donate once they have the link and the organiser cannot touch any of this donation since the money sits in escrow with a licensed partner and can only be paid directly to verified recipients.',
        'Third, every donor gets a receipt showing their own share of each payment.',
    ], 'This is the intended live giving flow. Actual provider payment, custody and independent checks are simulated or unbuilt.'),
    section('How we keep Kairos running.', [
        'Kairos is built to be run, not sold.',
        "We aim to cover running costs through donations and grants from NGOs. Without that support, we'd tentatively take two percent per donation, capped at five thousand naira per cause. Donors see the fee before confirming.",
    ], 'NGO support is not secured. Upkeep is tentative and the cap is per cause.'),
    section('Watch the payment become a receipt.', [
        'The next slide shows a quick demonstration of how it works.',
    ], 'Play the recording once at normal speed. Its pace and the four 3-second section cards are already in the file. The transcript below is the recording, not extra live narration.',
        is_demo=True, video_seconds=DEMO['duration_seconds'],
        recorded_transcript=DEMO['transcript_paragraphs'], recorded_transcript_pauses=DEMO['card_pauses']),
    section('Responsible operation', [
        'It is worth reiterating that we store no sensitive data and do not keep any money. Since we are integrating the services with licensed and verified third parties, our product is easily scalable and secure.',
    ], 'Supplied wording is preserved. The slide identifies this as the intended operating model. The prototype uses hosted account, cause and evidence services; a partnership does not by itself guarantee security.'),
    section('What runs today.', [
        'The accounting, donor shares, notifications and public ledger are running.',
        'Every integration with third parties is simulated for now.',
    ], 'Distinguish simulated identity, custody and settlement from the real Claude interview and hosted application and data services.'),
    section('Where we start. Where we go next.', [
        "We start with school fees because they're easy to verify in Nigeria. We have spoken with our department bodies that help raise funds for students and have got a very positive response.",
        'We will also target church communities where there is already some level of trust. Each community can shape Kairos to fit its needs. In a church like TWB, the admin approves every request, and the person being helped stays anonymous to the givers.',
        'Then we plan to move to hospitals and other service providers.',
    ], 'Retain the supplied phrasing. Departmental feedback is qualitative interest, not a completed live-money pilot. Church communities are a target, not yet a partner. Community admin approval and anonymous recipients are planned, not built; donor anonymity works today.'),
    section('Abigail, Miracle and Ugochukwu.', [
        "And this is the team. I'm Miracle, the product designer. Abigail is our team lead and product manager, and Ugochukwu is our CTO and software engineer.",
    ], 'Introduce all three people on the slide. Either Ugochukwu or Miracle can lead this presentation.'),
    section('Give with proof, not faith.', [
        'In short, Kairos turns charitable giving from an act of blind trust into one of complete transparency.',
        "We are not claiming to make fraud impossible. We're building Kairos to make it very difficult, visible, traceable, capped and unprofitable.",
        "Thank you so much. We're Team Kairos.",
    ], 'Thank them, then stop.'),
]


def words(paragraphs):
    return sum(len(p.split()) for p in paragraphs)


# Plan the six minutes: the demo plays in full; the live words share the rest evenly.
LIVE_WORDS = sum(words(s['paragraphs']) for s in SLIDES)
LIVE_SECONDS = ALLOWANCE_SECONDS - DEMO['duration_seconds']
WORDS_PER_MINUTE = LIVE_WORDS / LIVE_SECONDS * 60
for s in SLIDES:
    s['seconds'] = words(s['paragraphs']) / LIVE_WORDS * LIVE_SECONDS + s.get('video_seconds', 0)


def slides_for_presenter(presenter):
    def spoken(p):
        if presenter == 'ugochukwu':
            p = p.replace('My name is Omohuma Miracle,', 'My name is Ndujekwu Ugochukwu,')
            p = p.replace("I'm Miracle, the product designer. Abigail is our team lead and product manager, and Ugochukwu is our CTO and software engineer.",
                          "I'm Ugochukwu, the CTO and software engineer. Abigail is our team lead and product manager, and Miracle is our product designer.")
        return p
    return [dict(s, speaker=PRESENTERS[presenter]['name'], paragraphs=[spoken(p) for p in s['paragraphs']]) for s in SLIDES]


SHORT_PITCH = [SLIDES[-1]['paragraphs'][0] + ' ' + SLIDES[-1]['paragraphs'][2]]
GROUPS = [(g, [q for q in QA['questions'] if q['category'] == g]) for g in QA['groups']]
QUESTIONS = QA['questions']

META = dict(title='Kairos | TWB AI Hackathon pitch', team=TEAM, version='twb-2026-12-13')
PAGE = dict(
    header='TWB AI Hackathon 2026\nChallenge 08 · No One Left Behind',
    description='Kairos pitch room for the TWB AI Hackathon: the six-minute script, the demo, and the judges’ questions.',
    hero_kicker='TWB AI Hackathon · Sunday demos',
    hero_title='Give with proof, not faith.',
    hero_status='Working prototype · simulated settlement',
    footer='Team Kairos · TWB AI Hackathon 2026',
    script_title='Kairos: TWB AI Hackathon pitch script',
    script_intro=(f'Ten slides, six minutes including the {DEMO["duration_seconds"] / 60:.0f}:{DEMO["duration_seconds"] % 60:02.0f} demo. '
                  'The script is the APWEN finale script with the new slide 2. The recorded demo transcript sits under slide 5 and is not extra live narration.'),
    qa_title=f'Kairos: {len(QUESTIONS)} questions for the TWB judges',
    qa_intro='Answers keep the working prototype, the simulated steps and the launch plans apart. Start with the TWB group, then the questions marked “Rehearse first”.',
    qa_page_intro=f'{len(QUESTIONS)} questions across {len(GROUPS)} topics. Start with the TWB group and the {sum(q["priority"] for q in QUESTIONS)} marked “Rehearse first”.',
    prep_kicker='Sunday 13 December · Ikoyi',
    prep_title='Six minutes. One cause, paid and receipted.',
    prep_intro='Every team demos on Sunday. The pitch and the demo share the six minutes.',
    timing_note='The timer counts up. Slide times are a plan that fits six minutes with the demo played in full.',
    checklist=[
        'Download the PowerPoint with the demo from Drive and open it on the presenting laptop.',
        'Play slide 5 once before going on stage to check the sound. Play it at normal speed.',
        'Choose the presenter on this page; the opening and team lines follow that choice.',
        'Rehearse with the timer: live speech needs a brisk pace to land at six minutes.',
        'Keep the simulated steps explicit: bank transfer, Remita settlement and NIN lookup.',
        'Read the TWB questions first, then the ones marked “Rehearse first”.',
        'Have the Drive folder open as a backup for the deck PDF and the demo.',
    ],
    criteria=[['Practical relevance and impact (25)', 'Slides 2 and 8'], ['Innovation and use of AI (20)', 'Slides 3 and 5'],
              ['How well the prototype works (20)', 'Slides 5 and 7'], ['User experience and design (15)', 'Slide 5'],
              ['Feasibility and room to grow (10)', 'Slides 4 and 8'], ['Responsible AI, privacy and security (5)', 'Slides 6 and 7'],
              ['Presentation and demo (5)', 'The whole six minutes']],
    focus_label='Challenge 08:',
    focus_note='Kairos covers how help moves and is receipted. Private requests, matching and welfare-team approval are not built yet.',
    source_note='Script: the APWEN finale script with the new slide 2. Deck: the Faith & Tech (Hult) design. Demo: the APWEN finale recording with the anonymous donation.',
)
EVENT = dict(
    name='TWB AI Hackathon 2026', focus='The WaterBrook Church · Ikoyi · 11 to 13 December',
    schedule=[f'Six minutes in total. The demo takes {DEMO["duration_seconds"]:.0f} seconds; the live script has {LIVE_WORDS} words, about {WORDS_PER_MINUTE:.0f} words a minute.',
              'Demo 5, responsible operation 6, what runs today 7, where we start 8, team 9, closing 10.'],
    assess='Judged out of 100: relevance and impact 25, AI 20, prototype 20, design 15, feasibility 10, responsible AI 5, presentation 5.',
    spoken='The published budget, the named provider payment and the personal receipt connect the need to each giver.',
    follow_up='Play the demo at 1x. The section cards and pace are already in the file.',
)
