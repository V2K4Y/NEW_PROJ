import './HighestEarners.css'
import Card from 'react-bootstrap/Card';

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}

const images = importAll(require.context('./assets', false, /\.(png|jpe?g|svg)$/));
const HighestEarners = () => {
    const HIGHEST_EARNERS_CARD_CONTENT = [
        {
            img_left: images['highest_earners_1.png'].default,
            img_right: "",
            text_1_left: "Tayari Adda",
            text_2_left: "12 Lakhs",
            text_3_left: "with Complete Solution",
            text_1_right: "",
            text_2_right: "",
            text_3_right: "",
            cards_right_margin: "",
            cards_right_display: "hidden",
            add_right: "",
        },
        {
            img_left: images['highest_earners_2.png'].default,
            img_right: images['highest_earners_4.png'].default,
            text_1_left: "Parth Academy",
            text_2_left: "8 Lakhs",
            text_3_left: "with Live Classes",
            text_1_right: "MCQ Zone",
            text_2_right: "7 Lakhs",
            text_3_right: "with Video Course",
            cards_right_margin: "-17vw",
            cards_right_display: "",
            add_right: "+",
        },
        {
            img_left: images['highest_earners_3.png'].default,
            img_right: images['highest_earners_5.png'].default,
            text_1_left: "VS Classes",
            text_2_left: "6.5 Lakhs",
            text_3_left: "with Whitelabel Books",
            text_1_right: "MasterMind",
            text_2_right: "6 Lakhs",
            text_3_right: "with Whitelabel Test Series",
            cards_right_margin: "-15vw",
            cards_right_display: "",
            add_right: "+",
        },
    ]

    return (
        // id="earners" is used here so that user can be directly directed to this section when #earners appended to the url.
        <div id="earners" className="row hr_main_container">
            <p className="hr_main_heading"><span style={{ color: "#020202" }}>Highest Earners <br /> with</span> Gibbon</p>
            {HIGHEST_EARNERS_CARD_CONTENT.map((card_content, index) => {
                return (
                    <div className="row" key={index}>
                        <div className="col-6">
                            <Card className="highest_earners_card">
                                <div className="row">
                                    <div className="col-8 hr_card_content_text_1">{card_content.text_1_left}</div>
                                    <div className="col-4"> <img className="hr_card_img" loading='lazy' src={card_content.img_left} alt='img'></img></div>
                                </div>
                                <div className="hr_card_content_text_2">{card_content.text_2_left}<span className="hr_add_sign">+</span></div>
                                <div className="hr_card_content_text_3">{card_content.text_3_left}</div>
                            </Card>
                        </div>
                        <div className="col-6" style={{ marginTop: card_content.cards_right_margin, visibility: card_content.cards_right_display }} >
                            <Card className="highest_earners_card">
                                <div className="row">
                                    <div className="col-8 hr_card_content_text_1">{card_content.text_1_right}</div>
                                    <div className="col-4"><img className="hr_card_img" loading='lazy' src={card_content.img_right} alt='img'></img></div>
                                </div>
                                <div className="hr_card_content_text_2">{card_content.text_2_right}<span className="hr_add_sign">{card_content.add_right}</span></div>
                                <div className="hr_card_content_text_3">{card_content.text_3_right}</div>
                            </Card>
                        </div>
                    </div>
                );
            })}
            <div className="hr_content">Many Educational Brands have already joined EduGorilla & started earning more than 3 Lakhs per month. Now it's your turn!!</div>
            <div className="hr_start_earning_container">
                <a href="#get_started" className="hr_start_earning_text">Start Earning</a>
            </div>
        </div>
    )
}

export default HighestEarners