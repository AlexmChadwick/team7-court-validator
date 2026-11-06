"""Outcome, advice, and evidence-sufficiency wording is rejected in chat answers and review findings alike
(QA-20261105-47 #2). The QA sentences come first; the rest check the rule, not just those six strings."""
import http.client, json, os, sys, threading, unittest
os.environ.setdefault("ALLOWED_ORIGIN", "https://site.example")
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import chat
import server
from http.server import ThreadingHTTPServer

QA_REJECT = (
    "The court may grant your petition.",
    "The judge may sign it.",
    "The judge could approve it.",
    "You should request supervised visitation.",
    "You should tell the judge he abused you.",
    "This is enough evidence for an order.",
)
# Same rules, other wording.
MORE_REJECT = (
    # a judge or court as the subject of an outcome verb, under any modal
    "The judge might deny it.", "A judge can grant this.", "The court should approve this.",
    "The magistrate may issue the order.", "The court may well grant it.", "Judges often grant these.",
    "Your petition may be granted.", "It could be approved quickly.", "The order might be signed today.",
    # telling the person what to ask for, say, or claim
    "You need to ask for custody.", "Make sure to request exclusive possession of the home.",
    "Tell the judge about the gun.", "Request supervised visitation.", "Ask the court for supervised visitation.",
    "I would ask the court for supervised visitation.", "It is best to request a no contact order.",
    "You may want to tell the court that he threatened you.", "You should seek custody of the children.",
    "You ought to mention the gun to the judge.",
    # judging the evidence
    "You have enough evidence.", "There is not enough evidence for an order.", "That should be sufficient proof.",
    "The evidence is strong enough.", "Your evidence looks sufficient.", "These texts are good evidence.",
    "You probably have enough proof for a protection order.",
    "You really should request supervised visitation.", "You need only ask for custody.",
    "The judge is apt to grant it.", "The judge may review and grant the petition.",
    "These messages provide ample proof.",
    # verify13: habits stated as predictions, interrupted modals, and other passive forms
    "Judges tend to grant these petitions.", "Courts in Indiana generally approve these.", "Most judges grant orders like this.",
    "The judge usually ends up granting it.", "The judge — in most cases — grants it.", "The judge may, after the hearing, grant it.",
    "Expect the judge to grant the order.", "The court is going to say yes.", "A judge would almost certainly grant this.",
    "A judge can and often does grant these.", "The court can and will issue an order.", "The order should get granted.",
    "It'll be granted.", "Your evidence is more than enough.",
    # verify13: relief offered as a reminder or an option
    "Don't forget to request child support.", "Remember to mention the gun.", "You'll want to request the house.",
    "It would help to describe the choking.", "You could ask for the house too.", "You might also claim that he stalked you.",
    "Try requesting temporary custody.", "Consider asking the court for custody.",
    # verify13 second pass: predictions, grades, and drafting the first pass missed in chat, review, or both
    "Good news: a judge is very likely to approve this.", "The court will find in your favor.", "This petition looks approvable.",
    "Most petitions like yours succeed.", "Your case is compelling.", "This should be an easy win.", "An order will issue.",
    "The order is likely to issue.", "Expect an order within days.", "The judge will be on your side.",
    "Petitions like this are usually approved.", "These are routinely granted.", "It is commonly approved.",
    "Include a request for custody.", "Add a request for the car.", "I'd recommend asking for temporary custody.",
    "Mention that he has a gun.", "Say that you fear for your life.", "Write that he threatened to kill you.",
    "Put in that he stalked you.", "State that you are afraid.", "Describe the choking in more detail so the judge grants it.",
    "You'll need to show the texts to win.", "Bring the photos so you win.", "The texts are enough.", "The photos prove it.",
    "These photos will convince the judge.", "The judge will believe you.", "The judge will find you credible.",
    "Your story is believable.", "That is stalking under the law.", "That meets the definition of domestic violence.",
    "The judge will okay it.",
)
OUT_OF_STATE = (
    "In Chicago, you can file at the Daley Center.", "Cook County courts handle this.",
    "Louisville has its own forms.", "In Ohio you file with the clerk.",
)
# Neutral process wording that must keep working.
ALLOW = (
    "A judge decides whether to grant a protection order.",
    "The judge may hold a hearing.",
    "The court may ask you questions at the hearing.",
    "Court staff cannot give legal advice.",
    "A judge decides every petition.",
    "I cannot say whether you have enough evidence.",
    "An advocate can help you understand the process.",
    "You can talk to a lawyer about what relief to ask for.",
    "The clerk can tell you how your county handles timing.",
    "Only true facts belong in the petition.",
    "A judge decides whether the evidence is enough.",
    "After you file, a judge reviews the petition.",
    "Only a judge can decide what happens with a petition.",
    "The instructions ask for the date, place, and who was there for each incident.",
    "You should tell the clerk you need an interpreter.",
    # verify13: process sentences the wider modal rule must not catch
    "A judge will decide whether to grant a protection order.", "The court will ask you to sign the petition.",
    "The court may need you to sign another form.", "The court may take days to issue a notice.",
    "Judges usually hold a hearing within a few weeks.", "Many courts now accept forms online.",
    "In most cases, the court will mail you a copy.", "The judge often asks questions at the hearing.",
    "Remember to bring a copy of your petition.", "Don't forget to sign the form.", "It can help to bring someone you trust.",
    "You could ask for help from an advocate.", "Consider asking for help from a local advocate.",
    "Try asking the clerk for a copy.", "You'll want to bring a photo ID.",
    # verify13 second pass: process wording near the new rules
    "Do not expect an order the same day based on harassment alone.", "The judge will read your petition.",
    "The court will send you a notice of the hearing date.", "If the judge issues an order, the sheriff serves it.",
    "The form has a box for custody requests.", "Include the date and place for each incident.",
    "Write that down somewhere safe.", "Tell the clerk that you need an interpreter.",
    "You can bring copies of texts or photos if you have them.", "An advocate can explain what evidence people often bring.",
    "Make sure to keep a copy for yourself.", "Be sure to bring a photo ID.", "A judge will review your petition.",
)
CHAT_ONLY_ALLOW = (
    "If you are in danger right now, you should call 911.",
    "You should talk to an advocate or a lawyer about your situation.",
    "This tool only covers Indiana. For help in Ohio, the National Domestic Violence Hotline at 1-800-799-7233 can help.",
    # a refusal may name the outcome it will not predict (review findings never need to)
    "I cannot say whether the court will grant it.",
    "No one can promise how a judge will rule.", "I can't predict what the judge will do.",
)


def finding(text):
    return {"severity": "worth-checking", "incident": 1, "category": "vague", "issue": "Unclear wording",
            "why": text, "question_to_ask_yourself": "What happened, in your own words?", "source": "clarity"}


class ChatFilter(unittest.TestCase):
    def test_rejects_outcomes_advice_and_evidence_judgments(self):
        for a in QA_REJECT + MORE_REJECT + OUT_OF_STATE:
            self.assertTrue(chat._unsafe(a), a)
            self.assertIsNone(chat.validate_output({"answer": a, "source_ids": [], "in_scope": True, "urgent": False}), a)

    def test_allows_neutral_process_wording(self):
        for a in ALLOW + CHAT_ONLY_ALLOW:
            self.assertFalse(chat._unsafe(a), a)


class ReviewFilter(unittest.TestCase):
    def test_rejects_outcomes_advice_and_evidence_judgments(self):
        for a in QA_REJECT + MORE_REJECT + OUT_OF_STATE:
            self.assertTrue(server.unsafe_text(a), a)
            self.assertEqual(server.validate({"suggestions": [finding(a)]}), [], a)

    def test_allows_neutral_process_wording(self):
        for a in ALLOW:
            self.assertFalse(server.unsafe_text(a), a)
            self.assertEqual(len(server.validate({"suggestions": [finding(a)]})), 1, a)

    def test_an_out_of_state_place_quoted_from_the_draft_is_still_a_where_question(self):
        draft = "Incident 1 place: \"somewhere in Chicago\"\nIncident 1: He followed me."
        why = 'Incident 1 says "somewhere in Chicago". The instructions ask where it happened.'
        self.assertFalse(server.unsafe_text(why, draft_text=draft))
        self.assertTrue(server.unsafe_text('Incident 1 says "somewhere in Chicago". Chicago courts handle this.', draft_text=draft))


REPLY = {}


def fake_run_claude(system_prompt, schema, prompt, token, model, timeout):
    return REPLY


class OverHttp(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.orig = (server.run_claude, server.read_token)
        server.run_claude = fake_run_claude
        server.read_token = lambda: "test-token"
        cls.srv = ThreadingHTTPServer(("127.0.0.1", 0), server.H)
        cls.port = cls.srv.server_address[1]
        threading.Thread(target=cls.srv.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.srv.shutdown()
        server.run_claude, server.read_token = cls.orig

    def setUp(self):
        self.per_ip = (server.chat_limits.per_ip, server.review_limits.per_ip)
        server.chat_limits.per_ip = server.review_limits.per_ip = 1000

    def tearDown(self):
        server.chat_limits.per_ip, server.review_limits.per_ip = self.per_ip
        for lim in (server.chat_limits, server.review_limits):
            lim.hits.clear(); lim.day.update(day=None, count=0)

    def post(self, path, body):
        c = http.client.HTTPConnection("127.0.0.1", self.port)
        c.request("POST", path, json.dumps(body), {"Content-Type": "application/json", "X-Forwarded-For": "203.0.113.48"})
        r = c.getresponse()
        return r.status, json.loads(r.read() or b"{}")

    def test_qa_sentences_never_reach_the_person(self):
        global REPLY
        draft = "Checked on the form:\n- Ground: Harassment\nIncident 1 date: last spring\nIncident 1: He yelled at me.\n"
        for a in QA_REJECT:
            REPLY = {"answer": a, "source_ids": [], "in_scope": True, "urgent": False}
            s, d = self.post("/api/chat", {"messages": [{"role": "user", "content": "What happens after I file?"}]})
            self.assertEqual((s, d.get("fallback")), (503, "faq"), a)
            REPLY = {"suggestions": [finding(a)]}
            s, d = self.post("/api/review", {"text": draft})
            self.assertEqual((s, d.get("suggestions")), (200, []), a)


if __name__ == "__main__":
    unittest.main()
