import { Component } from 'react';
import './GibbonBookDemo.css';
import $ from 'jquery';
import Card from 'react-bootstrap/Card';
import { CgNotes } from "react-icons/cg";
import { FiVideo } from "react-icons/fi";
import { MdSupportAgent, MdDevices } from "react-icons/md";
import { BsArrowUp } from "react-icons/bs";
import TrustedByV2 from '../../general_components/mobile/TrustedByV2';

//https://codepen.io/hi-im-si/pen/ALgzqo:-refer here to know more about below code.
class TxtRotate {
    constructor(element, data_rotate, period) {
        this.data_rotate = data_rotate;
        this.element = element;
        this.loop_num = 0;
        this.period = parseInt(period);
        this.txt = '';
        this.tick();
        this.is_deleting = false;
    }
    tick() {
        let i = this.loop_num % this.data_rotate.length;
        let full_txt = this.data_rotate[i];

        if (this.is_deleting) {
            this.txt = full_txt.substring(0, this.txt.length - 1);
        } else {
            this.txt = full_txt.substring(0, this.txt.length + 1);
        }

        this.element.innerHTML = '<span class="wrap">' + this.txt + '</span>';

        let delta = 300 - Math.random() * 100;

        if (this.is_deleting) { delta /= 2; }

        if (!this.is_deleting && this.txt === full_txt) {
            delta = this.period;
            this.is_deleting = true;
        } else if (this.is_deleting && this.txt === '') {
            this.is_deleting = false;
            this.loop_num++;
            delta = 500;
        }

        setTimeout(() => {
            this.tick();
        }, delta);
    }
}

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}

const images = importAll(require.context('../../../assets', false, /\.(png|jpe?g|svg)$/));
const TEXT_IMAGE_CHANGE_GROUP = [
    ["Get Free Tech + Content + Support", "card_1", images['mobile_book_demo_1.jpg'].default, "#card_1", <MdSupportAgent />],
    ["Your Own Website & Android App", "card_2", images['mobile_book_demo_2.jpg'].default, "#card_2", <MdDevices />],
    ["Get Content for 1400+ Exams", "card_3", images['mobile_book_demo_3.jpg'].default, "#card_3", <CgNotes />],
    [<>{"Record live"}<br />{"classes"}<br /></>, "card_4", images['mobile_book_demo_4.jpg'].default, "#card_4", <FiVideo />],
]

// When the user scrolls down 20px from the top of the document, show the button
window.onscroll = function() {scrollFunction()};

function scrollFunction() {
  if (document.body.scrollTop > 20 || document.documentElement.scrollTop > 20) {
   $(".fixed_top_arrow").css("display","block")
  } else {
    $(".fixed_top_arrow").css("display","none");
  }
}
class GibbonBookDemo extends Component {
    constructor(props) {
        super(props)
        this.state = {
            text_idx: 0,
        }
    }

    componentDidMount() {
        let elements = document.getElementsByClassName('txt-rotate');
        for (let i = 0; i < elements.length; i++) {
            let data_rotate = elements[i].getAttribute('data_rotate_array');
            let period = elements[i].getAttribute('data_period');
            if (data_rotate) {
                new TxtRotate(elements[i], JSON.parse(data_rotate), period);
            }
        }
        this.timeout = setInterval(() => {
            $(".first_fold_text_and_image_change").fadeOut(400, () => {
                this.setState({ text_idx: (this.state.text_idx + 1) % TEXT_IMAGE_CHANGE_GROUP.length });
                $(".first_fold_text_and_image_change").fadeIn();
                // eslint-disable-next-line
                if (this.state.text_idx === this.state.text_idx) {
                    $(TEXT_IMAGE_CHANGE_GROUP[this.state.text_idx % TEXT_IMAGE_CHANGE_GROUP.length][3]).css({ 'background-color': '#F0502E', 'color': '#FFFFFF' })
                    $(TEXT_IMAGE_CHANGE_GROUP[this.state.text_idx % TEXT_IMAGE_CHANGE_GROUP.length][3]).siblings().css({ 'background-color': 'transparent', 'color': '#404040' })
                }
            });
        }, 3000);
    }

    componentWillUnmount() {
        clearInterval(this.timeout);
    }

    render() {
        return (
            //id="on_top" onclick makes page jump to top of page .
            <div className="row mobile_book_demo_banner" id="on_top">
                <div className="col-12">
                    <div className="book_demo_heading_container">
                        <div className="book_demo_heading_static">Make your <br />
                            <span className="txt-rotate book_demo_heading_dynamic" data_period="2000" data_rotate_array='[ "SCHOOL", "COLLEGE", "COACHING INSTITUTE", "TRAINING CENTER", "ACADEMY" ]'></span>
                        </div>
                        <div className="book_demo_heading_static">Online Ready</div>
                    </div>
                    <div className="book_demo_top_content">Create Video Courses, Conduct LIVE <br /> Classes  & much more <br /> with <span className="book_demo_underline">Gibbon</span></div>
                    <div className="row image_and_card_change_container">
                        <div className="col-6 first_fold_text_and_image_change">
                            <img src={TEXT_IMAGE_CHANGE_GROUP[this.state.text_idx % TEXT_IMAGE_CHANGE_GROUP.length][2]} alt='brand' loading="lazy" style={{ width: "100%" }}></img>
                        </div>
                        <div className='col-6 card_col_change_container'>
                            {TEXT_IMAGE_CHANGE_GROUP.map((text_img_changing_group, index) =>
                                <Card body id={text_img_changing_group[1]} key={index} className="col_chaning_card" style={{ backgroundColor: "transparent" }}>
                                    <div className="row">
                                        <div className="col-2 cards_icons">{text_img_changing_group[4]}</div>
                                        <div className="col-10"><span style={{ padding: "0%" }}>{text_img_changing_group[0]}</span></div>
                                    </div>
                                </Card>
                            )}
                        </div>
                    </div>
                    <div className="book_demo_top_content" style={{ fontWeight: "600", marginTop: "5%" }}>Ready To Get Started?</div>
                    <div className="book_demo_mob_container">
                        <a href="#get_started" className="book_demo_mob_text">Book A Free Demo</a>
                    </div>
                    {/* Clicking an anchor with href="#" will move the scroll position to the top. */}
                    <a href="#on_top" className="fixed_top_arrow">Top<br /><BsArrowUp className="fixed_top_arrow_icon" /></a>
                    <TrustedByV2 />
                    <div className="homepage_arrow_container">
                        <a href="#educators"><div  className="homepage_arrow"></div></a>
                    </div>
                </div>
            </div>
        )
    }
}

export default GibbonBookDemo