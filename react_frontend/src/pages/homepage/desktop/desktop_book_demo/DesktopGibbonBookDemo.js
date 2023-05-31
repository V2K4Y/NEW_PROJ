import { Component } from 'react';
import './DesktopGibbonBookDemo.css';
import { BsArrowUp } from "react-icons/bs";
import $ from 'jquery';
import DesktopForm from '../../../general_components/desktop/DesktopForm';
import ReviewContainer from '../../../general_components/common/review_container/ReviewContainer';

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

        this.element.innerHTML = '<span class="desktop_wrap">' + this.txt + '</span>';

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

const images = importAll(require.context('./assets', false, /\.(png|jpe?g|gif|svg)$/));

const IMAGE_CHANGE_GROUP = [
    [images['top_banner_img1.png'].default, images['book_demo_1.png'].default],
    [images['top_banner_img2.png'].default, images['book_demo_2.png'].default],
    [images['top_banner_img3.png'].default, images['book_demo_3.png'].default],
    [images['top_banner_img4.png'].default, images['book_demo_4.png'].default],
    [images['top_banner_img5.png'].default, images['book_demo_5.png'].default]
]

// When the user scrolls down 20px from the top of the document, show the button
window.onscroll = function () { scrollFunction() };

function scrollFunction() {
    if (document.body.scrollTop > 20) {
        $(".desktop_fixed_top_arrow").css("display", "block")
    } else {
        $(".desktop_fixed_top_arrow").css("display", "none");
    }
}
class DesktopGibbonBookDemo extends Component {
    constructor(props) {
        super(props)
        this.state = {
            image_counter_idx: 0,
            add_fade_in_out_classes: 'img_fade'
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
        this.animate_img_interval = setInterval(() => {
            let current_idx = this.state.image_counter_idx;
            this.setState({
                add_fade_in_out_classes: 'img_fade hide'
            }, () => {
                setTimeout(() => {
                    this.setState({
                        image_counter_idx: current_idx + 1,
                        add_fade_in_out_classes: 'img_fade'
                    })
                }, 200)
            })
        }, 3000);
    }

    componentWillUnmount() {
        clearInterval(this.animate_img_interval);
    }

    render() {
        return (
            <div className="row desktop_book_demo_banner book_demo_container" style={window.location.pathname === '/ppc' ? { paddingTop: '6%', background: '#FFFFFF' } : {}}>
                <div className="col-12">
                    <div className="desktop_book_demo_heading_container" style={window.location.pathname === '/ppc' ? { paddingBottom: '4%' } : {}}>
                        <div className="desktop_book_demo_heading_static">Get Online Ready
                            <span className="desktop_book_demo_underline">Educational Platform</span> for
                        </div>
                        <div className="txt-rotate desktop_book_demo_heading_dynamic" data_period="2000" data_rotate_array='[ "CREATORS", "EDUCATORS", "INSTITUTES", "SCHOOLS" ]'></div>
                        <div className="desktop_book_demo_heading_static">in 30 Minutes</div>
                        {
                            window.location.pathname === '/ppc' ?
                                <div className="book_demo_increase_revenue_desktop">Increase Revenue by <span style={{ color: '#F0512C' }}>25X</span></div>
                                :
                                <div className="desktop_book_demo_top_content">Create Video Courses, Conduct LIVE Classes & much more.</div>
                        }
                    </div>
                    {
                        window.location.pathname === '/ppc' ? <DesktopForm /> :
                            <div className="row desktop_semi_circle_background text-center img_container">
                                <div className="col-2 img_fade">
                                    <img src={IMAGE_CHANGE_GROUP[(this.state.image_counter_idx + 5) % IMAGE_CHANGE_GROUP.length][0]} className={`image_change_1 size_check ${this.state.add_fade_in_out_classes}`} loading="lazy" alt="img_1" ></img>
                                </div>
                                <div className="col-2 img_fade">
                                    <img src={IMAGE_CHANGE_GROUP[(this.state.image_counter_idx + 4) % IMAGE_CHANGE_GROUP.length][0]} className={`image_change_2 size_check ${this.state.add_fade_in_out_classes}`} loading="lazy" alt="img_2" ></img>
                                </div>
                                <div className="col-4 img_fade">
                                    <img src={IMAGE_CHANGE_GROUP[(this.state.image_counter_idx + 3) % IMAGE_CHANGE_GROUP.length][1]} className={`image_change_3 size_check ${this.state.add_fade_in_out_classes}`} loading="lazy" alt="img_4" ></img>
                                    <div className="book_demo_desktop_container">
                                        <a href="#get_started" className="book_demo_desktop_text">Book A Free Demo</a>
                                    </div>
                                    <ReviewContainer />
                                </div>
                                <div className="col-2 img_fade">
                                    <img src={IMAGE_CHANGE_GROUP[(this.state.image_counter_idx + 2) % IMAGE_CHANGE_GROUP.length][0]} className={`image_change_4 size_check ${this.state.add_fade_in_out_classes}`} loading="lazy" alt="img_5" ></img>
                                </div>
                                <div className="col-2 img_fade">
                                    <img src={IMAGE_CHANGE_GROUP[(this.state.image_counter_idx + 1) % IMAGE_CHANGE_GROUP.length][0]} className={`image_change_5 size_check ${this.state.add_fade_in_out_classes}`} loading="lazy" alt="img_6" ></img>
                                </div>
                            </div>
                    }
                    {/* Clicking an anchor with href="#" will move the scroll position to the top. */}
                    {/* eslint-disable-next-line */}
                    <a href="#" className="desktop_fixed_top_arrow">Top<br /><BsArrowUp className="desktop_fixed_top_arrow_icon" /></a>
                </div>
            </div>
        )
    }
}

export default DesktopGibbonBookDemo