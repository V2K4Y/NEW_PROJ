import './HighestEarners.css'
import Card from 'react-bootstrap/Card';
import GibbonLine from '../GibbonLine';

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
            text_1_left: "Zayed Academy",
            text_2_left: "55,000 AED",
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
            text_1_left: "Vertex Advisor",
            text_2_left: "38,000 £",
            text_3_left: "with Live Classes",
            text_1_right: "Morphy Zone",
            text_2_right: "40,000 $",
            text_3_right: "with Video Course",
            cards_right_margin: "-11vw",
            cards_right_display: "",
            add_right: "+",
        },
        {
            img_left: images['highest_earners_3.png'].default,
            img_right: images['highest_earners_5.png'].default,
            text_1_left: "Aeronca Centre",
            text_2_left: "35,000 EUR",
            text_3_left: "with Whitelabel Books",
            text_1_right: "MasterMind",
            text_2_right: "6 Lakhs",
            text_3_right: "with Whitelabel Test Series",
            cards_right_margin: "-11vw",
            cards_right_display: "",
            add_right: "+",
        },
    ]

    return (
        // id="earners" is used here so that user can be directly directed to this section when #earners appended to the url.
        <div id="earners" className="row hr_main_container">
            <div className="hr_main_heading"><span style={{ color: "#020202" }}>Highest Earners <br /> with</span> Gibbon
                <div style={{ marginTop: '2%', marginBottom: '5%' }}>
                    <GibbonLine />
                </div>
            </div>
            {HIGHEST_EARNERS_CARD_CONTENT.map((card_content, index) => {
                return (
                    <div className='row' key={index} style={{ marginLeft: 'auto', marginRight: 'auto' }}>
                        <div className="col-6" style={{ paddingLeft: '0%', paddingRight: '1.2%' }}>
                            <Card className="highest_earners_card">
                                <div className="row">
                                    <div className="col-8 hr_card_content_text_1">{card_content.text_1_left}
                                    </div>
                                    <div className="col-4" style={{ height: '1.8em'}}><img className="hr_card_img" style={{ height: '100%' }} loading='lazy' src={card_content.img_left} alt='img'></img></div>
                                </div>
                                <div className="hr_card_content_text_2">{card_content.text_2_left}<span className="hr_add_sign">+</span></div>
                                <div className="hr_card_content_text_3">{card_content.text_3_left}</div>
                            </Card>
                        </div>
                        <div className="col-6" style={{ marginTop: card_content.cards_right_margin, visibility: card_content.cards_right_display,paddingLeft:'1.2%',paddingRight:'0%' }} >
                            <Card className="highest_earners_card">
                                <div className="row">
                                    <div className="col-8 hr_card_content_text_1">{card_content.text_1_right}</div>
                                    <div className="col-4" style={{ height: '1.8em'}}><img className="hr_card_img" style={{ height: '100%' }} loading='lazy' src={card_content.img_right} alt='img'></img></div>
                                </div>
                                <div className="hr_card_content_text_2">{card_content.text_2_right}<span className="hr_add_sign">{card_content.add_right}</span></div>
                                <div className="hr_card_content_text_3">{card_content.text_3_right}</div>
                            </Card>
                        </div>
                    </div>
                );
            })}
            <div className="hr_content">Many Educational Brands have already joined EduGorilla & have seen an increase in their revenue by <span style={{ color: '#F0512C',fontWeight:'500' }}>25X.</span> Now it's your turn!!
                <div style={{ marginTop: '4%' }}>
                    <GibbonLine />
                </div>
            </div>
            <div className="hr_start_earning_container">
                <a href="#get_started" className="hr_start_earning_text">Start Earning</a>
            </div>
        </div>
    )
}

export default HighestEarners