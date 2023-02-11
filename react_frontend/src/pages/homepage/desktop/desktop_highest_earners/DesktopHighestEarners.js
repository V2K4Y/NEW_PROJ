import './DesktopHighestEarners.css'
import Card from 'react-bootstrap/Card';
import DesktopLine from '../DesktopLine';

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}

const images = importAll(require.context('../../mobile/highest_earners/assets', false, /\.(png|jpe?g|svg)$/));
const DesktopHighestEarners = () => {
    const DESKTOP_HIGHEST_EARNERS_CARD_CONTENT_ROW_1 = [
        {
            img: images['highest_earners_1.png'].default,
            text_1: "Zayed Academy",
            text_2: "55,000 AED",
            text_3: "with Complete Solution",
        },
        {
            img: images['highest_earners_2.png'].default,
            text_1: "Vertex Advisor",
            text_2: "38,000 £",
            text_3: "with Live Classes",
        },
        {
            img: images['highest_earners_3.png'].default,
            text_1: "Aeronca Centre",
            text_2: "35,000 EUR",
            text_3: "with Whitelabel Books",
        },
    ]
    const DESKTOP_HIGHEST_EARNERS_CARD_CONTENT_ROW_2 = [
        {
            img: images['highest_earners_4.png'].default,
            text_1: "Morphy Zone",
            text_2: "40,000 $",
            text_3: "with Video Course",
            margin_left: "17%"
        },
        {
            img: images['highest_earners_5.png'].default,
            text_1: "MasterMind",
            text_2: "6 Lakhs",
            text_3: "with Whitelabel Test Series",
            margin_left: "0"
        },
    ]
    return (
        // id="earners" is used here so that user can be directly directed to this section when #earners appended to the url.
        <div id="earners" className="row desktop_hr_main_container">
            <div className="col-12">
                <p className="desktop_hr_main_heading"><span style={{ color: "#020202" }}>Highest Earners with</span> Gibbon</p>
                <div style={{marginBottom:'2%'}}>
                    <DesktopLine />
                </div>
                <div className="row cards_row_1">
                    {DESKTOP_HIGHEST_EARNERS_CARD_CONTENT_ROW_1.map((card_content, index) => {
                        return (
                            <div className="col-4" key={index}>
                                <Card className="desktop_highest_earners_card">
                                    <div className="row">
                                        <div className="col-8 desktop_hr_card_content_text_1">{card_content.text_1}</div>
                                        <div className="col-4 desktop_hr_card_img_container"> <img className="desktop_hr_card_img" src={card_content.img} alt='img'></img></div>
                                    </div>
                                    <div className="desktop_hr_card_content_text_2">{card_content.text_2}<span className="desktop_hr_add_sign">+</span></div>
                                    <div className="desktop_hr_card_content_text_3">{card_content.text_3}</div>
                                </Card>
                            </div>
                        );
                    })}
                </div>
                <div className="row cards_row_2">
                    {DESKTOP_HIGHEST_EARNERS_CARD_CONTENT_ROW_2.map((card_content, index) => {
                        return (
                            <div className="col-4" key={index} style={{marginLeft:card_content.margin_left}} >
                                <Card className="desktop_highest_earners_card">
                                    <div className="row">
                                        <div className="col-8 desktop_hr_card_content_text_1">{card_content.text_1}</div>
                                        <div className="col-4 desktop_hr_card_img_container"> <img className="desktop_hr_card_img" src={card_content.img} alt='img'></img></div>
                                    </div>
                                    <div className="desktop_hr_card_content_text_2">{card_content.text_2}<span className="desktop_hr_add_sign">+</span></div>
                                    <div className="desktop_hr_card_content_text_3">{card_content.text_3}</div>
                                </Card>
                            </div>
                        );
                    })}
                </div>
                <div className="desktop_hr_content">Many Educational Brands have already joined EduGorilla & have seen an increase in their revenue by <span style={{ color: '#F0512C',fontWeight:'500' }}>25X</span>. Now it's your turn!!</div>
                <div className="desktop_hr_start_earning_container">
                    <a href="#get_started" className="desktop_hr_start_earning_text">Start Earning</a>
                </div>
            </div>
        </div>
    )
}

export default DesktopHighestEarners