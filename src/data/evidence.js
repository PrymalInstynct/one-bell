// What the app is built on. Every source was read (at least its abstract) before it was written down here.
const doi = x => `https://doi.org/${x}`;
export const SOURCES = {
  acsm: { by: 'Currier and others, ACSM position stand', year: 2026, title: 'Resistance training prescription for muscle function, hypertrophy, and physical performance in healthy adults: an overview of reviews', url: doi('10.1249/MSS.0000000000003897') },
  who: { by: 'Bull and others, World Health Organization', year: 2020, title: 'World Health Organization 2020 guidelines on physical activity and sedentary behaviour', url: doi('10.1136/bjsports-2020-102955') },
  jay11: { by: 'Jay and others', year: 2011, title: 'Kettlebell training for musculoskeletal and cardiovascular health: a randomized controlled trial', url: doi('10.5271/sjweh.3136') },
  jay13: { by: 'Jay and others', year: 2013, title: 'Effects of kettlebell training on postural coordination and jump performance: a randomized controlled trial', url: doi('10.1519/JSC.0b013e318267a1aa') },
  lake: { by: 'Lake and Lauder', year: 2012, title: 'Kettlebell swing training improves maximal and explosive strength', url: doi('10.1519/JSC.0b013e31825c2c9b') },
  mcgill: { by: 'McGill and Marshall', year: 2012, title: 'Kettlebell swing, snatch, and bottoms-up carry: back and hip muscle activation, motion, and low back loads', url: doi('10.1519/JSC.0b013e31823a4063') },
  farrar: { by: 'Farrar and others', year: 2010, title: 'Oxygen cost of kettlebell swings', url: doi('10.1519/JSC.0b013e3181d15516') },
  meigh19: { by: 'Meigh and others', year: 2019, title: 'Kettlebell training in clinical practice: a scoping review', url: doi('10.1186/s13102-019-0130-z') },
  meigh22: { by: 'Meigh and others', year: 2022, title: 'Effects of supervised high-intensity hardstyle kettlebell training on grip strength and health-related physical fitness in insufficiently active older adults: the BELL pragmatic controlled trial', url: doi('10.1186/s12877-022-02958-z') },
  schoenfeld: { by: 'Schoenfeld and others', year: 2019, title: 'How many times per week should a muscle be trained to maximize muscle hypertrophy? A systematic review and meta-analysis', url: doi('10.1080/02640414.2018.1555906') },
  robinson: { by: 'Robinson and others', year: 2024, title: 'Exploring the dose-response relationship between estimated resistance training proximity to failure, strength gain, and muscle hypertrophy', url: doi('10.1007/s40279-024-02069-2') },
  fyfe: { by: 'Fyfe and others', year: 2022, title: 'Minimal-dose resistance training for improving muscle mass, strength, and function: a narrative review', url: doi('10.1007/s40279-021-01605-8') },
  bazvalle: { by: 'Baz-Valle and others', year: 2019, title: 'The effects of exercise variation in muscle thickness, maximal strength and motivation in resistance trained men', url: doi('10.1371/journal.pone.0226989') },
  mazeas: { by: 'Mazeas and others', year: 2022, title: 'Evaluating the effectiveness of gamification on physical activity: systematic review and meta-analysis', url: doi('10.2196/26779') },
  behm: { by: 'Behm and others', year: 2016, title: 'Acute effects of muscle stretching on physical performance, range of motion, and injury incidence in healthy active individuals: a systematic review', url: doi('10.1139/apnm-2015-0235') },
  warneke: { by: 'Warneke and others', year: 2024, title: 'Foam rolling and stretching do not provide superior acute flexibility and stiffness improvements compared to any other warm-up intervention', url: doi('10.1016/j.jshs.2024.01.006') },
  afonso: { by: 'Afonso and others', year: 2026, title: 'How effective is stretching for injury prevention? A large-scale systematic review with meta-analysis', url: doi('10.1007/s40279-026-02559-5') },
  hooren: { by: 'Van Hooren and Peake', year: 2018, title: 'Do we need a cool-down after exercise? A narrative review', url: doi('10.1007/s40279-018-0916-2') },
  isiklar: { by: 'Işıklar and others', year: 2026, title: 'Shoulder muscular activation during common kettlebell exercises: a randomized cross-sectional surface EMG study', url: doi('10.1080/09593985.2026.2654028') },
};
export const CLAIMS = [
  { group: 'What a kettlebell does', items: [
    { title: 'Swings train your engine and your hips at once', text: 'In one test, people did about 265 two-hand swings in 12 minutes. Their hearts worked at 87% of maximum, their oxygen use at 65%. In another, young men did 12 minutes of swing intervals twice a week. Their maximum strength rose by 10% and their jumps by 20%, about as much as in a group that did jump squats.', does: 'Interval workouts lean on swings, and one workout pairs them with get-ups.', from: ['farrar', 'lake'] },
    { title: 'Your back can gain from it', text: 'Three short sessions a week for eight weeks lowered neck, shoulder and lower back pain in a trial with 40 adults, compared with a group that did not train. A lab study found that a swing pushes on the spine in a different direction than an ordinary lift. Many lifters say their backs feel better, a few say it bothers them.', does: 'If your back complains, tell the app in Settings. It then leaves out the moves that ask most of it.', from: ['jay11', 'mcgill'] },
    { title: 'It works at an older age too', text: 'Adults of 59 to 79 who had been inactive trained for three months under supervision. Their grip got 6 to 7 kg stronger and they walked about 42 metres further in six minutes. Nobody had a serious problem.', does: 'Everybody starts with simple moves. Harder ones open after practice.', from: ['meigh22'] },
    { title: 'It is not magic', text: 'A review of 99 publications found that the effects of kettlebell training were typically trivial to small. The first trial above did not find better fitness, and a second one found quicker balance reactions but no higher jumps than in the group that did not train.', does: 'The app helps you keep going. That matters more than the tool.', from: ['meigh19', 'jay11', 'jay13'] },
  ] },
  { group: 'How your workouts are put together', items: [
    { title: 'Two or more days a week, two or three good sets', text: 'The 2026 guidance of the American College of Sports Medicine: strength grows more with heavy loads, full movement, two or three sets and at least two days a week. Muscle size grows more with ten or more sets a week. Training to failure, planned phases and the type of equipment made no consistent difference.', does: 'Your weekly goal starts at three days, and the Body page counts your sets. One bell is often light for strong legs, so the app offers slower, one-sided and longer sets, and tells you when a heavier bell makes sense.', from: ['acsm'] },
    { title: 'Spread the work the way you like', text: 'When the weekly number of sets is the same, it makes no difference for size how many days you spread them over.', does: 'The app follows what is rested instead of a fixed schedule.', from: ['schoenfeld'] },
    { title: 'You can stop before failure', text: 'Strength grows about the same when you stop a few reps early. Muscle size grows somewhat better close to failure.', does: 'Rep targets leave a little in the tank. “More muscle” gives you more sets.', from: ['robinson'] },
    { title: 'Short workouts count', text: 'Small weekly doses, even split into “exercise snacks”, can improve strength, above all for people who are starting.', does: 'There is always a short workout on the table.', from: ['fyfe'] },
    { title: 'Variety keeps you interested', text: 'In one study an app changed the exercises every session. Strength grew as much as with a fixed plan, and motivation went up. At one of the measured spots, only the fixed plan made the muscle thicker.', does: 'The exercises change, the basic patterns stay: hinge, squat, push, pull, carry, core.', from: ['bazvalle'] },
    { title: 'How much in total', text: 'The World Health Organization advises 150 to 300 minutes of moderate or 75 to 150 minutes of vigorous activity a week, plus regular strength work.', does: 'Your progress page adds up your minutes. Walks and rides count for you too, even if the app can’t see them.', from: ['who'] },
  ] },
  { group: 'Warm-up and stretching', items: [
    { title: 'Move first, stretch later', text: 'Long, still stretches right before a workout cost a little strength, about 4% on average. Moving stretches gave a small gain. For range of motion, other warm-up activity works as well as stretching.', does: 'Warm-ups move. Still stretches come at the end.', from: ['behm', 'warneke'] },
    { title: 'Stretching will not prevent injuries', text: 'The newest review found no clear protection, with low certainty. Cool-downs also do little for soreness or recovery, although your heart and breathing settle sooner.', does: 'We include stretches because they make you more flexible and are a pleasant end. No other promise.', from: ['afonso', 'hooren'] },
  ] },
  { group: 'Points, streaks and estimates', items: [
    { title: 'Games help, a bit', text: 'Points and levels got people to move more in 16 trials. The effect was small to medium and got smaller after the game ended.', does: 'The streak counts weeks, not days, so a rest day never breaks it.', from: ['mazeas'] },
    { title: 'The recovery map is an estimate', text: 'No app can see how tired a muscle is. One Bell adds up your sets and how hard they felt, and assumes that half of the tiredness is gone after a day. That is our own rule of thumb, not a measurement.', does: 'If your body says something else, believe your body.', from: [] },
  ] },
];
export const COACHES = [
  { name: 'Pavel Tsatsouline', text: 'made kettlebells popular in the West, and the pairing of swings with Turkish get-ups. Our “Swings and get-ups” workout follows that idea.' },
  { name: 'Dan John', text: 'gave the goblet squat its name and its fame. It is the first squat here for the same reason he uses it: the bell teaches you the shape.' },
  { name: 'Stuart McGill', text: 'studied what swings and one-sided carries do to the spine. The cues to brace, and the many carries, come from that line of work.' },
  { name: 'Gray Cook and Brett Jones', text: 'taught the get-up as a chain of positions to own one by one. That is why the half get-up comes first here.' },
];
