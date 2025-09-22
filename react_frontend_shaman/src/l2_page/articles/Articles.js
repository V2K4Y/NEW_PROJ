import { useRef, useState } from 'react';
import styles from "./Articles.module.css";
import ArticleImg from "../l2_assets/exam_updates.webp";
import { Modal } from 'react-bootstrap';
import MdArrowBackIosNew from '../../general_components/EGBackArrow';
import { Loader } from '../../general_components/loader/Loader';
import { randString, getIframeEventHandler, getCourseOrExamKeyword, overflow_multiline_text_style } from '../../Constant';
import { useTranslation } from 'react-i18next';

const Articles = ({ article_url, article_data, l2_name }) => {
    const { t } = useTranslation();
    const [show, setShow] = useState(false);
    const [show_loader, setShowLoader] = useState(false);
    const ref_article_iframe = useRef(null);
    const ref_article_modal = useRef(null);

    const toggleModal = () => {
        setShow((prev) => {
            const new_show = !prev;

            if (new_show && article_url !== null) {
                setShowLoader(true);

                const ev_sign = randString(); ref_article_iframe.current.setAttribute('ev_sign', ev_sign);
                getIframeEventHandler(ref_article_modal, ref_article_iframe, ev_sign, (e) => {
                    if (e.data.if_action === 'page_loaded') {
                        setShowLoader(false);
                    } else if (e.data.if_action === 'article_link_clicked') {
                        const msg_wv = {
                            wv_action: 'open_branding_offer_url',
                            wv_data: e.data.if_data,
                        };
                        window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
                    }
                });
            }

            return new_show;
        });
    }

    const modalOnEnteredCallback = () => {
        // Target all the anchor elements to enable click event on it.
        let anchor_array = ref_article_modal.current.dialog.getElementsByClassName('modal-body')[0].getElementsByTagName('a');
        for (const node of anchor_array) {
            let href = node.href;
            // To check relative url
            if (href.indexOf('/') === 0) {
                href = window.location.origin + href;
            }
            if (node.href) {
                node.style.color = "#9f1d1d";
                node.style.textDecoration = "underline";
                node.removeAttribute("href");
            }
            node.addEventListener('click', ((url) => {
                // If url is not present for some anchor tags then app will get crashed. So, Swift will only receive the event if url is present.
                if (url) {
                    return function () {
                        let msg_wv = {
                            'wv_action': 'open_branding_offer_url',
                            'wv_data': url
                        }
                        window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
                    }
                }
            })(href));
        };
    }

    return (
        <div className="row">
            <div className="col-12">
                <div className={styles.articles_heading}> {t('courses.articles.about')} {t(`courses.course_or_exam_keyword.${getCourseOrExamKeyword()}`).toUpperCase()}</div>
                <div className={`row m-0 ${styles.artciles_section_container}`}>
                    <div className="col-2 col-md-1 col-sm-1 align-self-center" style={{ padding: "0" }}>
                        <img className={styles.articles_img} src={ArticleImg} alt="exam_update_img" />
                    </div>
                    <div className={`col-7 col-md-9 col-sm-9 align-self-center ${styles.artciles_name}`} style={overflow_multiline_text_style}>{l2_name}</div>
                    <div className="col-3 col-md-2 col-sm-2 align-self-center" style={{ textAlign: 'right' }}><button className={styles.get_articles_detail_button} onClick={() => toggleModal()}> {t('courses.articles.details')} </button></div>
                </div>
                <Modal ref={ref_article_modal} show={show} fullscreen={true} onHide={() => toggleModal()} onEntered={() => { modalOnEnteredCallback() }}>
                    {show_loader ? <Loader /> : null}
                    <Modal.Header className={styles.arcticles_modal_header}><MdArrowBackIosNew className={styles.articles_back_arrow} onClick={() => toggleModal()}></MdArrowBackIosNew>{t('courses.articles.about')} {t(`courses.course_or_exam_keyword.${getCourseOrExamKeyword()}`).toUpperCase()} </Modal.Header>
                    <Modal.Body style={{ padding: "0", height: "100%" }}>
                        {article_url !== null
                            ? <iframe ref={ref_article_iframe} src={article_url.data} title="iframe" style={{ display: "block", width: "100%", height: "100%" }} ></iframe>
                            : <div>
                                {article_data.map((data, idx) => {
                                    return (
                                        <div key={idx} style={{ margin: '0 12px' }}>
                                            <div style={{ fontSize: '30px', color: 'rgb(184, 30, 30)', marginTop: '5px' }}>{data.card_title}</div>
                                            <div dangerouslySetInnerHTML={{ __html: data.card_desc }} style={{ backgroundColor: 'rgba(200, 200, 200, 0.18)', padding: '8px', fontFamily: 'poppins' }} ></div>
                                        </div>
                                    )
                                })}
                            </div>
                        }
                    </Modal.Body>
                </Modal>
            </div>
        </div>
    )

}

export default Articles;