import { Card } from 'react-bootstrap';
import pdf from './asset/pdf.svg';
import styles from './ELibraryCard.module.css';
import { isSafariBrowser, getL2IdAndNameFromCOICookie, overflow_multiline_text_style, isAppUpdatedToLatestVersion, BASE_URL, isIosMwebOpened, importAllImages } from '../../../Constant';
import arrow from '../../../assests/video_arrow.svg';
import { CircularProgressbar, buildStyles } from 'react-circular-progressbar';
import PWAOpenPDFELibraryModal from '../PWAOpenPDFELibraryModal';
import { useTranslation } from 'react-i18next';
import useELibraryCardData from '../../../hooks/useELibraryCardData';

const images = importAllImages(require.context('../../../assests', false, /\.(gif|jpe?g|svg)$/));

export const ELibraryCard = ({ state, handlers }) => {
    /*
        This function is defined to show e-book card.
        Props received on state and handlers:
        1. When called from ELibraryListScreenBase-
            (i) course_api_response - ELibrary Course Data
                DS-
                    0 - course_id
                    1 - course name
                    2 - course logo desktop
                    3 - course logo mobile
                    4 - original price
                    5 - current price
                    6 - [
                            [
                                ebook_id,
                                ebook_name,
                                is_ebook_free,
                                folder_id
                            ]
                    ]
                    7 - is_course_purchased
            (ii) data - ELibrary card data
                    DS- [ebook_id, ebook_name, is_ebook_free, folder_id]
            (iii) updateLoaderState - Function which is responsible to show/hide loader
            (iv) updateLoaderText - Function responsible to update loader text
            (v) errorStateHandler - Function responsible to show error dialog
            (vi) openCartPage - Function responsible to open the cart page for purchase
            (vii) downloaded_ebook_data - Data of downloaded ebooks
        2. When called from VideoListScreenBase-
            (i) course_api_response - Video Course Data
                DS-
                    0 - course_id
                    1 - course name
                    2 - course logo desktop
                    3 - course logo mobile
                    4 - original price
                    5 - current price
                    6 - [
                            [
                                video_id,
                                video_name,
                                video_duration,
                                video_thumbnail_link,
                                is_video_free,
                                study_material_data,
                                folder_id,
                                folder_name
                            ]
                    ]
                    7 - is_course_purchased
                    8 - course_validity
            (ii) data - Video's study material pdf data
                DS of data = [pdf_id, pdf_name, video_id, video_name]
            (iii) video_pdf - It contains a boolean value to decide whether it is called to show video's pdf or ebook's pdf.
            (iv) updateLoaderState - Function which is responsible to show/hide loader
            (v) errorStateHandler - Function responsible to show error dialog
    */
   const {video_pdf, course_api_response, data,  downloaded_ebook_data, allow_e_books_download } = state;
    const {openCartPage} = handlers;
    const {t, i18n} = useTranslation();
    const { ebook_download_completed, show_progress_bar, download_percent, open_pdf_url_pwa, hidePWAOpenPDFModalAndLoader, eBookClickHandler, downloadEbook  } = useELibraryCardData({ state, handlers})

    return (
        // Click is enabled on whole card in case of study matertial pdfs
        <Card className={styles.elibrary_list_card} onClick={() => video_pdf ? eBookClickHandler(data[0], true) : null}>
            <Card.Body style={{ padding: '0rem' }}>
                <div className="row" >
                    <div className={`col-2  ${styles.ebook_pdf_img_container}`}>
                        <div className='d-flex h-100'>
                            <img className='m-auto' style={{ width: '35px' }} loading='lazy' src={pdf} alt='pdf-img'></img>
                        </div>
                    </div>
                    <div className="col-7" style={{ margin: 'auto 0', paddingInlineStart: '0' }}>
                        <div className="row">
                            <span className={`col-12 ${styles.ebook_name}`} style={{...overflow_multiline_text_style}}>{data[1]}</span>
                        </div>
                    </div>
                    <div className="col-3" style={{ margin: 'auto 0', paddingInlineStart: '0' }}>
                        {video_pdf
                            ? <img className={i18n.language === 'ar' ? styles.rtl_arrow : styles.ltr_arrow} style={{ width: '25px' }} src={arrow} alt='arrow'></img>
                            : data[2] || course_api_response[7]
                                ? <div className='d-flex align-items-center ps-0 pe-0 justify-content-evenly'>
                                    {isAppUpdatedToLatestVersion(5.0)
                                        ? ebook_download_completed || Object.keys(downloaded_ebook_data).includes(data[0])
                                            ? <img loading='lazy' src={images['download_completed.svg']} alt='download-completed' style={{ width: '1.8em' }}></img>
                                            /* Show the download icon under these conditions:
                                                1. Opened in the iOS app
                                                2. On mWeb: When download is aloowed by admin.
                                                3. Hide the download icon in Safari browser because PDFs opened only instead of downloading.
                                            */
                                            : !isIosMwebOpened() || (allow_e_books_download && !isSafariBrowser())
                                                ? (!show_progress_bar
                                                    ? <img loading='lazy' src={images['download.svg']} alt='download' style={{ width: '1.8em' }} onClick={() => downloadEbook(course_api_response[0], course_api_response[1], data[0], data[1])}></img>
                                                    : <div style={{ width: '30px', height: '30px' }}>
                                                        <CircularProgressbar value={download_percent} text={`${Math.round(download_percent)}%`}
                                                            styles={buildStyles({
                                                                pathColor: '#a31818',
                                                                textColor: '#a31818',
                                                                textSize: '26px',
                                                            })}
                                                        />
                                                    </div>
                                                )
                                                : null
                                        : null
                                    }
                                    <span className={styles.ebook_view_option} onClick={() => { eBookClickHandler(data[0]) }}>{t('courses.common_btn_txt.view')}</span>
                                </div>
                                : <div>
                                    <img className="d-block m-auto" loading='lazy' src={images['lock.svg']} alt='lock-img' onClick={() => { openCartPage(BASE_URL + `/cart/exam_package/0?ebco_id=${course_api_response[0]}&l2_id=${getL2IdAndNameFromCOICookie()[0]}`); }}></img>
                                </div>
                        }
                    </div>
                </div>
            </Card.Body>
            {open_pdf_url_pwa
                ? <PWAOpenPDFELibraryModal hidePWAOpenPDFModal={hidePWAOpenPDFModalAndLoader} open_pdf_url_pwa={open_pdf_url_pwa} />
                : null
            }
        </Card>
    )
}

export default ELibraryCard